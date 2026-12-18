// Inputs are already available to the UI. Never infer mastery from a combined flag.
export function makeAdvisor() {
  const list = value => Array.isArray(value) ? value.filter(Boolean) : [];
  const number = value => {
    if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null;
    if (typeof value !== "string" || !/^\d+(?:[.,]\d+)?$/.test(value.trim())) return null;
    return Number(value.replace(",", "."));
  };
  const count = n => Number.isSafeInteger(number(n)) ? number(n) : null;
  const flag = v => typeof v === "boolean" ? v : null;
  const key = name => typeof name === "string" ? name.trim().toLowerCase() : "";
  const quality = {Intact:"完整",Exceptional:"优良","Excep.":"优良",Flawless:"无暇",Radiant:"光辉"};
  const byPrice = (a,b) => (b.price ?? -1) - (a.price ?? -1);

  function foundry(rows) {
    const lookup = new Map();
    const add = (id,item) => {
      if (!id) return;
      if (lookup.has(id) && lookup.get(id) !== item) lookup.set(id,null);
      else lookup.set(id,item);
    };
    for (const item of list(rows)) {
      if (key(item.name)) add(key(item.name)+" blueprint", item);
      for (const part of list(item.components)) {
        if (key(part.uniqueName)) add("id:"+key(part.uniqueName),item);
        add(key(part.name),item);
      }
    }
    return lookup;
  }

  function describe(row, index, rewardScreen=false) {
    const id = "id:"+key(row.uniqueName);
    const parent = index.has(id) ? index.get(id) : index.get(key(row.name));
    // The upstream OCR adapter also populates isPartOfOwned from parent.owned.
    // This cannot establish a craft history or mastery.
    const resultFlag = rewardScreen ? flag(row.isPartOfOwned) : null;
    const owned = flag(parent?.owned) ?? (resultFlag===true ? true : null);
    const mastered = flag(parent?.mastered);
    const building = flag(parent?.pendingInFoundry);
    const crafted = flag(parent?.crafted);
    const combined = rewardScreen ? null : flag(row.parentOwned);
    const stock = count(rewardScreen ? row.countOwned : row.quantityOwned);
    const required = rewardScreen ? count(row.totalToOwn) : null;
    const complete = [owned,mastered,building,crafted,combined].includes(true);
    const absent = stock === 0 || (stock == null && !rewardScreen && row.recipeNeccessaryComponents === false);
    const short = rewardScreen ? stock !== null && required > 0 && stock < required : absent;
    const known = combined === false || resultFlag === false ||
      (owned === false && mastered === false && building === false);
    const needed = Boolean(key(row.name)) && short && known && !complete &&
      row.recipeNeccessaryComponents !== true && !/^(?:\d+\s*[x×]?\s*)?(?:forma|福马)(?:\s*blueprint|蓝图)?$/i.test(row.name.trim());
    return {name:row.name,stock,required,owned,mastered,building,crafted,combined,needed};
  }

  function plan(rows, index, mode) {
    const entries = [];
    for (const [position,item] of (Array.isArray(rows)?rows:[]).entries()) {
      const meta = item?.normalData;
      const data = item?.custom;
      if (!key(meta?.name) || !data || count(meta.amountOwned) === 0) continue;
      const tiers = list(data.groupedDetails).filter(t=>count(t.num)>0).map(t=>({
        tier:Object.hasOwn(quality,t.tier) ? quality[t.tier] : "等级未知",
        count:count(t.num),price:number(t.expectedPlat)
      })).sort(byPrice);
      if (!tiers.length) {
        // The community summary can be a sum over tiers. It is not a per-open price.
        if (list(data.groupedDetails).length || !(count(meta.amountOwned)>0)) continue;
        tiers.push({tier:"等级未知",count:count(meta.amountOwned),price:null});
      }
      const parts = list(data.rewards).map(part=>describe(part,index));
      const missing = [...new Set(parts.filter(p=>p.needed).map(p=>p.name))];
      entries.push({...tiers[0],name:meta.name,position,parts,missing});
    }
    const priced = entries.filter(r=>r.price!==null);
    const needs = entries.filter(r=>r.missing.length);
    const collect = mode==="collect" && needs.length>0;
    const ranked = collect ? needs.sort((a,b)=>b.missing.length-a.missing.length || byPrice(a,b)) : priced.sort(byPrice);
    return {ranked,owned:entries.length,priced:priced.length,collect};
  }

  function rewards(rows, index, mode) {
    const cards = (Array.isArray(rows)?rows:[]).map((row,position)=>({
      ...describe(row||{},index,true),position,price:key(row?.name)?number(row.platinum):null
    }));
    const needed = cards.filter(c=>c.needed);
    const collect = mode==="collect" && needed.length>0;
    const choices = collect ? needed : cards.filter(c=>c.price!==null);
    const best = choices.sort(byPrice)[0];
    for (const card of cards) card.pick = Boolean(best && card.price===best.price && (!collect || card.needed));
    return {cards,collect};
  }
  return {foundry,describe,plan,rewards};
}

export function labelFor(text, parent) {
  if (!text || !parent || !/[a-z]/i.test(text) || text.length>120 || text.includes("{{")) return null;
  const core=text.trim();
  if(parent.closest(".relicItemOwnershipInfo")) {
    if(core==="Crafted") return text.replace(core,"成品已拥有");
    if(core==="Not crafted") return text.replace(core,"未确认持有");
  }
  const squad=/^Values assume ([1-4]) matching relics$/i.exec(core);
  if(squad) return text.replace(core,squad[1]+" 人开启相同遗物的平均收益");
  const total=/^(\d+) relics?( shown)?$/i.exec(core);
  if(total) return text.replace(core,(total[2]?"已显示 ":"")+total[1]+" 种遗物");
  if (!parent.closest(".worldDashboard, .sideEventPopup, .worldCycle, .sideEvent, .worldOverview, .worldSpiralName")) return null;
  const labels={Day:"白天",Night:"夜晚",Fass:"法斯",Vome:"沃姆",Cold:"寒冷",Warm:"温暖",Corpus:"科普斯",Grineer:"克隆尼",
    Fear:"恐惧",Joy:"喜悦",Anger:"愤怒",Envy:"嫉妒",Sorrow:"悲伤",", next":"，下个",Forecast:"预报",Zariman:"扎里曼号"};
  if (Object.hasOwn(labels,core)) return text.replace(core,labels[core]);
  const match=/^(?:(Arrives|Leaves) in )?((?:\d+\s*[dhms]\s*)+)$/i.exec(core);
  if (!match) return null;
  const unit={d:"天",h:"小时",m:"分",s:"秒"};
  const duration=match[2].replace(/(\d+)\s*([dhms])/gi,(_,n,u)=>n+unit[u.toLowerCase()]);
  return text.replace(core,duration+(match[1]?(/arrives/i.test(match[1])?"后抵达":"后离开"):""));
}
