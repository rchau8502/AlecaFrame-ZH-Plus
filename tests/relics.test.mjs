import test from "node:test";
import assert from "node:assert/strict";
import {JSDOM} from "jsdom";
import {setTimeout as wait} from "node:timers/promises";
import {bundle} from "../build.mjs";
import {makeAdvisor} from "../src/relics.mjs";
const advisor=makeAdvisor(), empty=new Map();
const mk=(id,value,rewards=[])=>({normalData:{name:"Meso "+id,amountOwned:2},custom:{
  expectedPlat:250,groupedDetails:[{tier:"Intact",num:2,expectedPlat:value},{tier:"Radiant",num:0,expectedPlat:90}],rewards}});
const missing={name:"Hildryn Prime Systems Blueprint",quantityOwned:0,parentOwned:false};
const sample=()=>[mk("A8","4,25"),mk("I1",2,[missing]),mk("Z9",null)];

test("only actual owned refinement EV, never a cross-tier sum or unowned roll",()=>{
  const rows=sample();
  rows[1].custom.groupedDetails[1].num=1;
  rows.push({...mk("K1",100), normalData:{name:"Meso K1",amountOwned:0}});
  const plan=advisor.plan(rows,empty,"plat");
  assert.equal(plan.owned,3);
  assert.equal(plan.priced,2);
  assert.deepEqual(plan.ranked.map(r=>[r.name,r.price,r.tier]),[["Meso I1",90,"光辉"],["Meso A8",4.25,"完整"]]);
  assert.equal(advisor.plan([mk("F1",-1)],empty,"plat").ranked.length,0);
  assert.equal(advisor.plan([mk("F1",0)],empty,"plat").ranked[0].price,0);
});
test("collection priority excludes mastered or owned results, unknown and duplicate needs",()=>{
  const rows=sample();
  rows[1].custom.rewards.push(missing,{...missing,name:"Forma Blueprint"},{name:"Unknown",quantityOwned:0});
  assert.deepEqual(advisor.plan(rows,empty,"collect").ranked[0].missing,[missing.name]);
  for(const f of ["mastered","owned","pendingInFoundry"]) {
    const idx=advisor.foundry([{[f]:true,components:[{name:missing.name}]}]);
    const p=advisor.plan(rows,idx,"collect");
    assert.equal(p.collect,false);
    assert.equal(p.ranked[0].name,"Meso A8");
  }
  const state=advisor.describe({...missing,parentOwned:true},empty);
  assert.equal(state.mastered,null);
  assert.equal(state.crafted,null);
  assert.equal(state.needed,false);
  const result=advisor.describe({name:"A",isPartOfOwned:true},empty,true);
  assert.equal(result.owned,true);
  assert.equal(result.crafted,null);
  assert.equal(result.mastered,null);
});
test("reward ties are preserved and missing counts never imply zero",()=>{
  const cards=[{name:"A",platinum:9},{name:"B",platinum:9},{name:"C",countOwned:1,totalToOwn:2,isPartOfOwned:false,platinum:2}];
  assert.deepEqual(advisor.rewards(cards,empty,"plat").cards.map(c=>c.pick),[true,true,false]);
  assert.deepEqual(advisor.rewards(cards,empty,"collect").cards.map(c=>c.pick),[false,false,true]);
  assert.equal(advisor.rewards([{name:"A",platinum:-1,isPartOfOwned:false,totalToOwn:1}],empty,"collect").cards[0].pick,false);
});
const code=await bundle();
function page(t,html,data={},path="main") {
  const {window:w}=new JSDOM(html,{url:"https://local.invalid/web/"+path+".html",pretendToBeVisual:true,runScripts:"outside-only"});
  t.after(()=>w.close());
  Object.assign(w,data);
  w.eval(code);
  return w;
}
test("foundry categories, timers and rerendered countdowns are scoped to the right controls",async t=>{
  const w=page(t,'<div class="foundryPlayerName">Day</div><div class="worldDashboard"><span>Fass</span><span>Corpus</span><small>Arrives in 7d 10h</small><em>1h 31m 1s</em><i>Fear</i><i>Joy</i><p>Day</p><b>Forecast</b></div><button>Secondary</button><button>Modular</button><button>Arch</button><button>Companion</button><h2>Relic Planner</h2><div>Values for opening one relic</div><button>All relics</button>');
  await wait(170);
  const d=w.document;
  for (const phrase of ["副武器","组合武器","空战","同伴","7天 10小时后抵达","1小时 31分 1秒","恐惧","喜悦","科普斯","法斯","白天","预报","全部遗物","单人开一枚遗物的平均收益","遗物规划"]) {
    assert.ok(d.body.textContent.includes(phrase),phrase+" in "+d.body.textContent);
  }
  assert.equal(d.body.firstChild.textContent,"Day");
  d.querySelector("em").textContent="12m 3s";
  await wait(180);
  assert.equal(d.querySelector("em").textContent,"12分 3秒");
});
test("planner follows filtered results, switches priority, and clears stale cards",async t=>{
  const app={items:sample(),resultsLimited:true,squadSize:1};
  const w=page(t,'<div id="currentStatusCACHE"></div><div class="relicPlannerWorkspace"><div id="relicPlannerMainBody"></div></div>',{relicPlannerApp:app});
  const d=w.document;
  await wait(170);
  const top=()=>d.querySelector(".zp-choice")?.textContent;
  assert.match(top(),/前纪 A8.*4.25/);
  assert.match(d.querySelector(".zp-summary").textContent,/旧数据.*仅已显示/);
  d.querySelector('[data-mode="collect"]').click();
  assert.match(top(),/前纪 I1.*可补 1/);
  d.querySelector(".zp-choice").click();
  assert.match(d.querySelector(".zp-details").textContent,/系统蓝图.*精通未知.*缺件/);
  assert.equal(d.querySelector(".zp-details").hidden,false);
  assert.equal(w.localStorage.getItem("alecaframe.zhplus.priority"),"collect");
  app.loading=true;
  d.querySelector("#relicPlannerMainBody").textContent="Loading";
  await wait(145);
  assert.equal(top(),undefined);
  assert.equal(d.querySelector(".zp-details").hidden,true);
  assert.equal(d.querySelectorAll(".zhplus").length,1);
});
test("recommendation and reward windows keep native slot order",async t=>{
  const pick=page(t,'<div class="relicRecommendationContainer"><div class="recommendedRelicsTitleText"></div><div class="recommendedRelicsContainer"><div class="recommendedRelic"></div><div class="recommendedRelic"></div></div></div>',{relicApp:{items:sample()}},"relicRecommendation");
  const app={relics:[{name:"A",platinum:5},{name:"B",platinum:8}]};
  const w=page(t,'<div class="relicHolder">'+('<div class="relic"><div class="relicItemOwnershipInfo"></div></div>').repeat(2)+'</div>',{relicsApp:app},"relicOverlay");
  await wait(160);
  assert.match(pick.document.querySelector(".recommendedRelicsTitleText").dataset.zpTitle,/前纪 A8/);
  assert.ok(pick.document.querySelector(".recommendedRelic").classList.contains("zp-pick"));
  const slots=w.document.querySelectorAll(".relic");
  assert.equal(slots[1].firstChild.dataset.zpPick,"最高白金");
  app.relics=[{name:"C",platinum:2}];
  slots[0].append("C");
  await wait(160);
  assert.equal(w.document.querySelector(".zp-pick"),null);
});
