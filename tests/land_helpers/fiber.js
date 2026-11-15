() => {
  window.__landHooks = function () {
    const el = document.querySelector('[data-testid="land-cockpit-lapchip"]') || document.querySelector('[data-testid="land-hud-strip"]') || document.querySelector('[data-testid="land-view-toggle"]') || document.querySelector('[data-testid="land-gameover-card"]');
    if (!el) return null;
    const k = Object.keys(el).find((x) => x.startsWith('__reactFiber$'));
    let f = el[k];
    while (f) {
      if (typeof f.type === 'function' && f.memoizedState) {
        let h = f.memoizedState, c = 0;
        while (h) { c++; h = h.next; }
        if (c > 60) break;
      }
      f = f.return;
    }
    if (!f) return null;
    const arr = [];
    let h = f.memoizedState;
    while (h) { arr.push(h); h = h.next; }
    return arr;
  };
  window.__numRefs = function () {
    const arr = window.__landHooks();
    if (!arr) return 'nofiber';
    const out = [];
    arr.forEach((h, i) => {
      const m = h.memoizedState;
      if (m && typeof m === 'object' && !Array.isArray(m) && Object.keys(m).length === 1 && 'current' in m && typeof m.current === 'number' && Number.isInteger(m.current) && m.current >= 0 && m.current <= 30) out.push(i + ':' + m.current);
    });
    return out.join(' ');
  };
  window.__setRef = function (i, v) { const arr = window.__landHooks(); arr[i].memoizedState.current = v; return true; };
  window.__getRef = function (i) { const arr = window.__landHooks(); return arr[i].memoizedState.current; };
  window.__grudge = function () {
    const arr = window.__landHooks() || [];
    for (const h of arr) { const m = h.memoizedState; if (m && typeof m === 'object' && m.current && typeof m.current === 'object' && 'playerDamage' in m.current) return { idx: arr.indexOf(h), g: m.current }; }
    return null;
  };
  return 'ok';
}
