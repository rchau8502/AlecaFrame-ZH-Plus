import {createHash} from "node:crypto";
import {readFileSync, writeFileSync, mkdirSync, copyFileSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {Script} from "node:vm";
import {topLevelChanges, cachedLabels, createQuery, attachPlanner} from "./src/search.mjs";
import {makeAdvisor, labelFor} from "./src/relics.mjs";
import {enhancePage} from "./src/panel.mjs";

export const commit = "be2514822eb0b8d18a4f7b95a9967d9a28cd63a5";
export const ui = "alecaframe-zh-cn.js";
export const items = "alecaframe-zh-cn-items.js";
export const sha = buf => createHash("sha256").update(buf).digest("hex");
const hashes = {
  [ui]: "750f6f1b0b76697be2900a49e81c30a35c83d2a2a6d6c9a225a724f4fcbb3a9e",
  [items]: "4944c649cc049d65bc3b72bb21b85612b3cb9790d64d3bdc0cf35662f2ef63e8"
};
export async function source(name) {
  if (!Object.hasOwn(hashes,name)) throw Error("Unexpected source");
  const bytes = process.env.ZH_SOURCE
    ? readFileSync(join(process.env.ZH_SOURCE,name))
    : Buffer.from(await (await fetch("https://raw.githubusercontent.com/DDA-007/AlecaFrame-ZH/"+commit+"/"+name)).arrayBuffer());
  if (sha(bytes) !== hashes[name]) throw Error("Unexpected upstream bytes for " + name);
  return bytes.toString("utf8").replaceAll("\r\n","\n");
}

export async function bundle() {
  const terms = JSON.parse(readFileSync(new URL("src/terms.json",import.meta.url)));
  const helpers = [topLevelChanges, cachedLabels, createQuery, attachPlanner, makeAdvisor, labelFor, enhancePage]
    .map(fn=>fn.toString().replaceAll("\r\n","\n")).join("\n");
  const css = readFileSync(new URL("src/style.css",import.meta.url),"utf8").replaceAll("\r\n","\n");
  let js = await source(ui);
  function edit(start, end, replacement) {
    const a = js.indexOf(start);
    const b = js.indexOf(end,a+start.length);
    if (a < 0 || b < 0 || js.indexOf(start,a+1) >= 0) throw Error("Ambiguous anchor "+start);
    js = js.slice(0,a) + replacement + "\n" + js.slice(b);
  }
  edit("  const translatedValues =", "  const displayOnlyItemTranslations =",
    "  Object.assign(translations," + JSON.stringify(terms,null,2) + ");\n  const translatedValues = new Set(Object.values(translations));");
  edit("  function getChineseSearchableItemName(", "  function filterInventoryItemsByChineseSearch(",
    helpers + "\n  const getChineseSearchableItemName = cachedLabels(translateDisplayOnlyItemName);\n"+
    "  const plannerQuery = createQuery(displayOnlyItemTranslations, compoundPartTranslations);");
  edit("  function itemMatchesChineseSearch(", "    if (!terms.length) return true;",
    "  function itemMatchesChineseSearch(item, terms, nameFields) {");
  edit("    return items.filter(item => itemMatchesChineseSearch(", "  }",
    "    const terms = getChineseSearchTerms(searchTerm);\n    return items.filter(item => itemMatchesChineseSearch(item, terms, nameFields));");
  edit("    const nodes = roots.filter((node, index)", "    for (const node of nodes)",
    "    const nodes = topLevelChanges(roots);");
  edit("  function waitForChineseInventorySearch(attempt = 0) {", "    enableChineseInventorySearch();",
    "  function waitForChineseInventorySearch(attempt = 0) {\n    attachPlanner(window.plugin?.get?.(), plannerQuery);");
  // The optional image audit polls 80 times and logs inventory details.
  js = js.replace("    auditInventoryItemPictures();", "");
  for (const node of ["node", "root"]) {
    const call = "translateString("+node+".nodeValue)";
    js = js.replaceAll(call,()=>"(labelFor("+node+".nodeValue,"+node+".parentElement) ?? "+call+")");
  }
  edit("    installHuijiWikiRedirect();","    observeTranslations();",
    "    installHuijiWikiRedirect();\n    try { enhancePage(window,makeAdvisor(),translateDisplayOnlyItemName,"+
    JSON.stringify(css)+"); } catch { console.warn('无法加载中文遗物建议'); }");
  new Script(js);
  return js;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = "dist/AlecaFrame-ZH-Plus";
  mkdirSync(out,{recursive:true});
  const data = await bundle();
  writeFileSync(join(out,ui), data);
  for (const name of ["README.md","LICENSE"]) copyFileSync(name, join(out,name));
  for (const name of ["Install.cmd","Restore.cmd","Manage.ps1"]) {
    const code = readFileSync(join("windows",name),"utf8")
      .replaceAll("@ORIGINAL@",hashes[ui]).replaceAll("@UPDATED@",sha(data))
      .replaceAll("@ITEMS@",hashes[items]).replace(/\r?\n/g,"\r\n");
    writeFileSync(join(out,name),(name.endsWith(".ps1") ? "\ufeff" : "") + code);
  }
  console.log("UI SHA-256",sha(data));
}
