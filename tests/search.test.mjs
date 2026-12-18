import test from "node:test";
import assert from "node:assert/strict";
import {createQuery, attachPlanner, topLevelChanges, cachedLabels} from "../src/search.mjs";
const convert = createQuery({"Argon Crystal":"氩结晶","Alloy Plate":"合金板","A":"同名","B":"同名","Boltor":"螺钉步枪"},
  {Blueprint:"蓝图", "Systems Blueprint":"系统蓝图", Receiver:"枪机"});

test("era, mixed width, relic code and part suffixes", () => {
  for (const [a,b] of [["前纪Ａ８遗物","Meso A8"],["古纪 遗物 i1","Lith I1"],["后纪","Axi"],
    ["安魂 Ⅲ","Requiem III"],["合金板","Alloy Plate"],["螺钉步枪Prime枪机","Boltor Prime Receiver"],
    ["Hildryn Prime系统蓝图","Hildryn Prime Systems Blueprint"],["枪机","Receiver"]]) assert.equal(convert(a),b);
});
test("ambiguous, incomplete, unsupported and English terms pass through", () => {
  for (const s of ["同名","同名蓝图","前纪X1xyz","some NEW thing","未知",null,10]) assert.equal(convert(s),s);
});
test("planner preserves flags, receiver, callback and return value; installs once", () => {
  const calls=[];
  const api={getFilteredRelicPlanner(...args){assert.equal(this,api);calls.push(args);return 21;}};
  attachPlanner(api,convert);
  const first=api.getFilteredRelicPlanner;
  attachPlanner(api,convert);
  assert.equal(api.getFilteredRelicPlanner,first);
  const cb=()=>{};
  const args=[true,false,false,true,cb];
  const filters={order:"plat",search:"中纪 N4",type:"owned",squadSize:"1"};
  assert.equal(api.getFilteredRelicPlanner(JSON.stringify(filters),...args),21);
  assert.deepEqual(calls[0],[JSON.stringify({...filters,search:"Neo N4"}),...args]);
  for(const s of ["{","null",'{"search": "Forma Blueprint"}']) {
    api.getFilteredRelicPlanner(s);
    assert.equal(calls.at(-1)[0],s);
  }
  assert.equal(attachPlanner(Object.freeze({getFilteredRelicPlanner(){}}),convert),false);
});
test("large sibling batches skip nested work", () => {
  const roots=Array.from({length:5000},()=>({parentNode:null}));
  const batch=roots.flatMap(n=>[{parentNode:{parentNode:n}},n]);
  assert.deepEqual(topLevelChanges(batch),roots);
});
test("bounded item label cache avoids repeated translation", () => {
  let count=0;
  const lookup=cachedLabels(s=>{count++;return s;},2);
  for (let i=0;i<1000;i++) assert.equal(lookup("Test"),"test");
  assert.equal(count,1);
  for (const s of ["x","y","Test"]) lookup(s);
  assert.equal(count,4);
});
