import {JSDOM} from "jsdom";
import {readFileSync} from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {setTimeout as wait} from "node:timers/promises";
import {bundle,items,source} from "../build.mjs";

test("pinned community UI works on a simulated 3.0.7 search interface", async t => {
  const html=process.env.MAIN_HTML ? readFileSync(process.env.MAIN_HTML,"utf8") : "<body></body>";
  const {window:w}=new JSDOM(html,{url:"https://example.invalid/web/main.html",pretendToBeVisual:true,runScripts:"outside-only"});
  t.after(()=>w.close());
  const d=w.document;
  const sample=d.createElement("div");
  sample.innerHTML='<button>Relic planner</button><span class="foundryPlayerName">Foundry</span><input placeholder="Search" value="Owned">';
  d.body.append(sample);
  const query=(s,all,cb)=>cb(true,JSON.stringify([{name:"Alloy Plate"},{name:"Argon Crystal"}]));
  const api={getFilteredInventory:query,getFilteredFoundry:query,getFilteredRelicPlanner:s=>JSON.parse(s).search};
  w.plugin={get:()=>api};
  w.inventoryApp={refresh(){}};
  w.foundryApp={refresh(){}};
  w.eval(await source(items));
  w.eval(await bundle());
  await wait(160);
  assert.equal(d.documentElement.lang,"zh-CN");
  assert.equal(sample.firstChild.textContent,"遗物规划");
  assert.equal(sample.querySelector("span").textContent,"Foundry");
  assert.equal(sample.lastChild.placeholder,"搜索");
  assert.equal(sample.lastChild.value,"Owned");
  if(process.env.MAIN_HTML) {
    const labels=[...d.querySelectorAll(".menuItem")].map(n=>n.textContent.trim());
    for(const label of ["遗物规划","铸造厂","段位助手","仓库"]) assert.ok(labels.includes(label),label);
  }
  sample.firstChild.textContent="Analyzing relics…";
  await wait(180);
  assert.equal(sample.firstChild.textContent,"正在分析遗物…");
  for (const key of ["getFilteredInventory","getFilteredFoundry"]) {
    let result;
    api[key](JSON.stringify({search:"合金板"}),false,(ok,data)=>{result=JSON.parse(data);});
    assert.deepEqual(result,[{name:"Alloy Plate"}]);
  }
  for(const [a,b] of [["前纪Ａ８","Meso A8"],["Hildryn Prime系统蓝图","Hildryn Prime Systems Blueprint"],["氩结晶","Argon Crystal"]]) {
    assert.equal(api.getFilteredRelicPlanner(JSON.stringify({search:a})),b);
  }
});
