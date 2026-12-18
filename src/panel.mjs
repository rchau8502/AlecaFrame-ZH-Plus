// UI-only enhancement. Operates on already rendered, authorized result sets.
export function enhancePage(w, advisor, translate, css) {
  const doc=w.document;
  if (doc.getElementById("zhplus-theme")) return;
  const add=(name,cls,text)=>{
    const el=doc.createElement(name);
    el.className=cls;
    if(text) el.textContent=text;
    return el;
  };
  const style=add("style","",css);
  style.id="zhplus-theme";
  doc.head.append(style);
  if(!/\/(main|relicRecommendation|relicOverlay)\.html$/i.test(w.location.pathname)) return;
  const modeKey="alecaframe.zhplus.priority";
  let mode="plat";
  try { if(w.localStorage.getItem(modeKey)==="collect") mode="collect"; } catch {}
  const price=p=>p==null?"均价未知":Number(p.toFixed(2))+" 白金";
  const name=s=>translate(s)||s;
  const evidence=p=>[
    p.stock==null?"数量未知":"持有 "+p.stock,
    p.owned===true?"成品已拥有":p.owned===false?"成品未持有":"成品未知",
    p.mastered===true?"已精通":p.mastered===false?"未精通":"精通未知",
    p.building===true?"铸造中":"",
    p.crafted===true?"已制作":p.crafted===false?"未制作":p.building===true?"":"制作未知",
    p.combined===true && p.owned==null?"成品已拥有、已精通或在铸造厂":"",
    p.needed?"缺件":""
  ].filter(Boolean).join(" · ");

  let bar,summary,results,details,signature;
  function mount(body) {
    if (bar?.isConnected && bar.parentElement===body.parentElement) return;
    bar=add("section","zhplus");
    bar.setAttribute("aria-label","遗物推荐");
    const head=add("div","zp-head");
    head.append(add("strong","","开启建议"));
    for(const [id,title] of [["plat","白金优先"],["collect","收集优先"]]) {
      const button=add("button","",title);
      button.type="button";
      button.dataset.mode=id;
      button.addEventListener("click",()=>{
        mode=id;
        try { w.localStorage.setItem(modeKey,id); } catch {}
        render();
      });
      head.append(button);
    }
    summary=add("span","zp-summary");
    summary.setAttribute("role","status");
    head.append(summary);
    results=add("div","zp-list");
    details=add("div","zp-details");
    details.id="zhplus-parts";
    details.hidden=true;
    bar.append(head,results,details);
    body.before(bar);
    signature=null;
  }

  function planner(getIndex) {
    const body=doc.querySelector("#relicPlannerMainBody");
    const app=w.relicPlannerApp;
    if(!body || !app || !body.closest(".relicPlannerWorkspace")) return;
    mount(body);
    const stale=["cache","errorButCached"].includes(w.foundryApp?.dataStatus) ||
      Boolean(doc.querySelector("#currentStatusCACHE:not(.hidden)"));
    const waiting=app.loadError?"加载失败，暂不推荐":app.inProgress||app.loading?"正在分析遗物…":
      app.updateNeeded?"请先更新遗物分析":"";
    const plan=advisor.plan(waiting?[]:app.items,getIndex(),mode);
    const top=plan.ranked.slice(0,3);
    const note=waiting || (!plan.owned?"当前结果没有已确认持有的遗物":
      !top.length?"没有可比较的价格或缺件记录":
      [mode==="collect"&&!plan.collect?"未确认缺件，按白金排名":"",
       app.resultsLimited?"仅已显示结果":"当前筛选","持有 "+plan.owned+" 种","有价 "+plan.priced+" 种",
       plan.collect?"按缺件种类排序":(Number(app.squadSize)||1)+" 人 · 单次期望"].filter(Boolean).join(" · "));
    const info=(stale?"旧数据 · ":"")+note;
    const next=JSON.stringify([mode,info,top]);
    if(next===signature) return;
    signature=next;
    for(const b of bar.querySelectorAll("button[data-mode]")) b.setAttribute("aria-pressed",String(b.dataset.mode===mode));
    summary.textContent=info;
    summary.title=info;
    details.hidden=true;
    details.replaceChildren();
    const nodes=top.map((r,i)=>{
      const card=add("button","zp-choice");
      card.type="button";
      card.setAttribute("aria-expanded","false");
      card.setAttribute("aria-controls",details.id);
      const line=add("span","zp-row");
      line.append(add("b","",String(i+1).padStart(2,"0")),add("strong","",name(r.name)),add("span","",price(r.price)));
      const note=r.missing.length?"可补 "+r.missing.length+" 种 · "+name(r.missing[0]):
        r.parts.length && r.parts.every(p=>p.stock>0)?"部件均有库存":"未确认缺件";
      card.append(line,add("span","zp-note",r.tier+" ×"+r.count+" · "+note));
      card.title="查看或收起 "+name(r.name)+" 的奖励与持有情况";
      card.addEventListener("click",()=>{
        const open=card.getAttribute("aria-expanded")!=="true";
        for(const other of results.children) other.setAttribute("aria-expanded",String(open&&other===card));
        details.hidden=!open;
        details.replaceChildren();
        if(!open) return;
        if(!r.parts.length) details.append(add("span","","没有奖励明细"));
        for(const p of r.parts) {
          const part=add("div",p.needed?"zp-needed":"");
          part.append(add("strong","",p.name?name(p.name):"未知奖励"),add("span","",evidence(p)));
          details.append(part);
        }
      });
      return card;
    });
    results.replaceChildren(...nodes);
    results.hidden=!nodes.length;
  }

  function picker(index) {
    const app=w.relicApp;
    const title=doc.querySelector(".recommendedRelicsTitleText");
    if(!title || !app) return;
    const plan=advisor.plan(app.error||app.loading||app.inProgress?[]:app.items,index,mode);
    const first=plan.ranked[0];
    const msg=first && [(plan.collect?"补缺":"白金"),name(first.name),first.tier,price(first.price),
      plan.collect?name(first.missing[0]):""].filter(Boolean).join(" · ");
    if(msg) title.dataset.zpTitle=msg;
    else delete title.dataset.zpTitle;
    doc.querySelectorAll(".recommendedRelicsContainer .recommendedRelic").forEach((node,i)=>{
      node.classList.toggle("zp-pick",i===first?.position);
    });
  }
  function screen(index) {
    const app=w.relicsApp;
    if(!app) return;
    const elements=doc.querySelectorAll(".relicHolder .relic");
    const valid=!app.loading&&!app.error&&elements.length===app.relics?.length;
    const {cards,collect}=advisor.rewards(valid?app.relics:[],index,mode);
    elements.forEach((el,i)=>{
      const card=cards[i];
      el.classList.toggle("zp-pick",Boolean(card?.pick));
      const status=el.querySelector(".relicItemOwnershipInfo");
      if(status) {
        if(card?.pick) status.dataset.zpPick=collect?"补缺首选":"最高白金";
        else delete status.dataset.zpPick;
        if(card) status.title=evidence(card);
        else status.removeAttribute("title");
      }
    });
  }

  let timer;
  function render() {
    const foundry=w.foundryApp;
    let index;
    const getIndex=()=>index??=advisor.foundry(foundry?.loading||foundry?.loadError||foundry?.dataStatus==="error"?[]:foundry?.items);
    planner(getIndex);
    if(w.relicApp) picker(getIndex());
    if(w.relicsApp) screen(getIndex());
  }
  function refresh() {
    if(timer!=null) return;
    timer=w.setTimeout(()=>{timer=null;render();},40);
  }
  w.addEventListener("storage",e=>{
    if(e.key===modeKey) {mode=e.newValue==="collect"?"collect":"plat";refresh();}
  });
  const targets=".relicPlannerWorkspace,.relicHolder,.relicRecommendationContainer,#currentStatusCACHE,.foundryGrid";
  const observer=new w.MutationObserver(records=>{
    for(const r of records) {
      const el=r.target.nodeType===1?r.target:r.target.parentElement;
      if(!el||el.closest(".zhplus")) continue;
      if(r.type==="characterData" && !el.closest(targets)) continue;
      if(r.type==="attributes" && el.id!=="currentStatusCACHE") continue;
      if(el.id==="currentStatusCACHE" || el.closest(targets) || [...r.addedNodes].some(n=>n.nodeType===1 && (n.matches(targets)||n.querySelector(targets)))) {
        refresh();break;
      }
    }
  });
  observer.observe(doc.body,{subtree:true,childList:true,characterData:true});
  const status=doc.querySelector("#currentStatusCACHE");
  if(status) observer.observe(status,{attributes:true,attributeFilter:["class"]});
  render();
}
