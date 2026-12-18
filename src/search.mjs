// These helpers are embedded in the upstream UI module at build time.
export function topLevelChanges(roots) {
  const changed = new Set(roots);
  return roots.filter(node => {
    for (let p = node.parentNode; p; p = p.parentNode) {
      if (changed.has(p)) return false;
    }
    return true;
  });
}

export function cachedLabels(translate, limit = 8192) {
  const cache = new Map();
  return name => {
    if (!cache.has(name)) {
      if (cache.size >= limit) cache.delete(cache.keys().next().value);
      cache.set(name, translate(name).toLowerCase());
    }
    return cache.get(name);
  };
}

export function createQuery(items, components) {
  const fold = s => s.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
  const era = {古纪:"Lith", 前纪:"Meso", 中纪:"Neo", 后纪:"Axi", 安魂:"Requiem"};
  let names;
  function lookup(s) {
    if (!names) {
      names = new Map();
      for (const [en, zh] of Object.entries(items)) {
        if (typeof zh !== "string" || !zh) continue;
        const key = fold(zh);
        // Ambiguous labels must never select an arbitrary item.
        names.set(key, names.has(key) ? null : en);
      }
    }
    return names.get(s);
  }
  const parts = Object.entries(components).map(([en, zh]) => [en, fold(zh)])
    .sort((a,b) => b[1].length - a[1].length);
  function equipment(s) {
    if (/^[a-z0-9][a-z0-9 .'-]*$/i.test(s)) return s.trim();
    const key = fold(s);
    const known = lookup(key);
    if (known !== undefined) return known;
    if (/ prime$/i.test(s) || /[\u3400-\u9fff]prime$/i.test(s)) {
      const base = lookup(key.slice(0, -5));
      if (base) return base + " Prime";
    }
    return null;
  }
  return raw => {
    if (typeof raw !== "string" || !/[\u3400-\u9fff]/.test(raw)) return raw;
    const s = raw.normalize("NFKC").trim().replace(/\s+/g, " ");
    const relic = /^(古纪|前纪|中纪|后纪|安魂)\s*(?:遗物\s*)?([a-z]\d+|i{1,3}|iv)?\s*(?:遗物)?$/i.exec(s);
    if (relic) return era[relic[1]] + (relic[2] ? " " + relic[2].toUpperCase() : "");
    const exact = equipment(s);
    if (exact) return exact;
    if (names.has(fold(s))) return raw;
    for (const [en, zh] of parts) {
      if (fold(s) === zh) return en;
      if (!s.endsWith(zh)) continue;
      const base = equipment(s.slice(0, -zh.length).trim());
      return base ? base + " " + en : raw;
    }
    return raw;
  };
}

export function attachPlanner(api, convert) {
  const original = api?.getFilteredRelicPlanner;
  if (typeof original !== "function") return false;
  if (original.zhPlus) return true;
  function query(filters, ...args) {
    let next = filters;
    if (typeof filters === "string" && filters.length <= 65536) {
      try {
        const parsed = JSON.parse(filters);
        const term = convert(parsed?.search);
        if (term !== parsed?.search) next = JSON.stringify({...parsed, search:term});
      } catch { /* Unknown payloads stay with the original handler. */ }
    }
    return original.call(this, next, ...args);
  }
  query.zhPlus = true;
  try {
    api.getFilteredRelicPlanner = query;
    return api.getFilteredRelicPlanner === query;
  } catch { return false; }
}
