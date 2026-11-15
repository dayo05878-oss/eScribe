() => {
  window.__scene = function () {
    const rects = Array.from(document.querySelectorAll('rect'));
    const grudge = rects.filter(r => (r.getAttribute('fill')||'').toUpperCase() === '#7F1D1D' && r.getAttribute('width') === '36' && r.getAttribute('height') === '46');
    const purple = rects.filter(r => (r.getAttribute('fill')||'').toUpperCase() === '#7C3AED');
    const stops = Array.from(document.querySelectorAll('stop')).map(s => (s.getAttribute('stop-color')||s.getAttribute('stopColor')||'').toUpperCase());
    const player = rects.find(r => (r.getAttribute('fill')||'').toUpperCase() === '#15803D' && r.getAttribute('width') === '36' && r.getAttribute('height') === '14');
    let gbox = null;
    if (grudge[0]) { const b = grudge[0].getBoundingClientRect(); gbox = [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; }
    let pbox = null;
    if (player) { const b = player.getBoundingClientRect(); pbox = [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; }
    const smoke = Array.from(document.querySelectorAll('g[opacity="0.55"] circle')).length;
    return { grudgeCount: grudge.length, gbox, pbox, purpleRivals: purple.length, hasCrimsonStops: stops.includes('#1F0A0A') && stops.includes('#450A0A'), smokeCircles: smoke };
  };
  window.__carXIdx = null;
  window.__forceHit = function () {
    const gr = window.__grudge();
    if (!gr) return 'nogrudge';
    const svg = document.querySelector('[data-testid="land-cockpit-lapchip"]');
    const rects = Array.from(document.querySelectorAll('rect'));
    const player = rects.find(r => (r.getAttribute('fill')||'').toUpperCase() === '#15803D' && r.getAttribute('width') === '36' && r.getAttribute('height') === '14');
    const tr = player.parentNode.getAttribute('transform') || '';
    const m = tr.match(/translate\(([-\d.]+)[ ,]+([-\d.]+)/);
    const ownerSvg = player.ownerSVGElement;
    const vb = ownerSvg.viewBox.baseVal;
    const carX = m ? (parseFloat(m[1]) + 18) / vb.width : 0.5;
    gr.g.x = carX; gr.g.targetX = carX; gr.g.y = 0.7; gr.g.tactic = 'TAIL_RAM'; gr.g.tacticStartedMs = performance.now(); gr.g.tacticDurationMs = 5000;
    return carX.toFixed(3);
  };
  return 'ok2';
}
