() => {
  window.__findRef = function (pred) {
    const arr = window.__landHooks() || [];
    const out = [];
    arr.forEach((h, i) => { const m = h.memoizedState; try { if (m && typeof m === 'object' && 'current' in m && pred(m.current)) out.push(i); } catch (e) {} });
    return out;
  };
  window.__champ = function () {
    const arr = window.__landHooks() || [];
    for (const h of arr) { const m = h.memoizedState; if (m && m.current && Array.isArray(m.current) && m.current[0] && m.current[0].id === 'PLAYER') return m.current.map(e => e.name + ':' + e.points + ':' + JSON.stringify(e.positions)); }
    return null;
  };
  window.__svgW = function () { const s = Array.from(document.querySelectorAll('svg')).map(x => { const b = x.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height), x.getAttribute('viewBox')]; }); return s; };
  return 'ok3';
}
