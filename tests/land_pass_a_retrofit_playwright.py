# Land Pass A retrofit — Playwright snippets used by iteration_61 (paste into browser_automation tool).
# Viewport: 844x390 landscape (MGC console is landscape-only; portrait 375 web gives a 2px play surface).
# Helpers:
#   longpress(): mouse down 700ms on [data-testid="land-debug-next"] -> advances level (6 jumps = L7 @ lap 14, 7 jumps = L8 @ lap 17)
#   drag("mgc-throttle", 0, -200) -> max throttle ; drag("mgc-bank-right", 150, 0) -> pin car to right edge (survives rivals)
# Checks performed:
#   1. land-cockpit-lapchip text per level  (L<n> · NAME | lap/endLap | RACE x/21)
#   2. debug jump entry laps: L2=0, L3=1, L4=3, L5=6, L6=11, L7=14, L8=17, L9=20
#   3. land-mirror-adjust-badge appears at L7 lap 15 + L8 lap 19/20; mirror dots circle[r="3"] opacity toggles 1 <-> 0.15
#   4. land-dodge-pill duration: baseline L6 PUSH-OFF ~1620ms, L7 lap16 "BLIND · BOX-IN" ~1130ms (0.7x)
#   5. land-gameover-replay after a mirror loss -> badge must NOT be present on L1 (currently FAILS)
#   6. Natural run: lights circle[r="9"] red->yellow->green, L4 water jump = +30 score spikes, debrief TOTAL > 0
JS_SNAPSHOT = """() => {
  const g = id => { const e = document.querySelector(`[data-testid="${id}"]`); return e ? e.innerText.replace(/\\n/g,' | ') : null; };
  const dots = Array.from(document.querySelectorAll('circle[r="3"]')).map(c => c.getAttribute('opacity') ?? '1');
  return {chip: g('land-cockpit-lapchip'), badge: g('land-mirror-adjust-badge'), warn: g('land-warn-banner'),
          dodge: g('land-dodge-pill'), go: g('land-gameover-card'), dots: dots.join(',')};
}"""
# iteration_62 retest (all PASS):
#   - REPLAY after L7 lap-15 mirror loss -> L1 has no land-mirror-adjust-badge, mirror dots stay 1 (no flicker),
#     L6 lap-12 PUSH-OFF pill lasted ~1593ms with non-BLIND label.
#   - L7 lap 17 -> L8: no "CRASH · L7 LAP 17" warning, lives unchanged (dodge cleared same tick).
#   - land-hud-strip count 0 in cockpit, 1 in EXTERIOR.
#   - 8 debug jumps from L1 -> L9, natural finish -> debrief TOTAL 0:17.0.
# Tip: install an in-page setInterval(30ms) logger of testID innerText changes (window.__log) to time dodge pills.
