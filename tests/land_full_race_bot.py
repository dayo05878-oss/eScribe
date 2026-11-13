# Land (SALIHUB) full 21-lap natural-finish bot — paste body into browser_automation (page provided).
# 844x390 landscape. Full throttle + simple dodge steering using DOM-read rival/player positions
# (rival = svg rect 28x40, player nose = rect 36x14 fill #15803D in cockpit view; ghost = rect 36x14 fill #86EFAC, excluded). Bank via clicks on mgc-bank-left.
import time
BASE = "https://mee-preview.preview.emergentagent.com"
errs = []
page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
page.on("pageerror", lambda e: errs.append("PAGEERR " + str(e)))
await page.set_viewport_size({"width": 844, "height": 390})
READ = """() => {
  const surf = document.querySelector('[data-testid="mgc-play-surface"] svg');
  if (!surf) return null;
  const sb = surf.getBoundingClientRect();
  const me = surf.querySelector('rect[width="36"][height="14"][fill="#15803D"]') || surf.querySelector('rect[width="36"][height="14"]:not([fill="#86EFAC"])');
  const mb = me ? me.getBoundingClientRect() : null;
  const rv = Array.from(surf.querySelectorAll('rect[width="28"][height="40"]')).map(r => { const b=r.getBoundingClientRect();
     return [(b.left + b.width/2 - sb.left)/sb.width, (b.top - sb.top)/sb.height]; });
  const t = document.body.innerText;
  const lv = t.match(/LIVES\\s*(\\d+)/), L = t.match(/LEVEL\\s*(\\d+)/), lap = t.match(/(LAP \\d+\\/\\d+|WARM-UP)/);
  return { px: mb ? (mb.left + mb.width/2 - sb.left)/sb.width : null, rv, lives: lv && +lv[1], L: L && +L[1], lap: lap && lap[1],
           dodge: t.includes('DODGE NOW'), ghost: !!document.querySelector('[data-testid="land-ghost-car"]') || !!surf.querySelector('rect[fill="#86EFAC"]'), over: !!document.querySelector('[data-testid="land-gameover-card"]') };
}"""
try:
    await page.goto(BASE + "/salihub/land", wait_until="networkidle")
    await page.wait_for_timeout(2500)
    await page.click('[data-testid="salihub-play-land"]', force=True)
    await page.wait_for_timeout(1000)
    thr = await page.locator('[data-testid="mgc-throttle"]').bounding_box()
    bk = await page.locator('[data-testid="mgc-bank-left"]').bounding_box()
    await page.mouse.click(thr['x'] + 5, thr['y'] + 3)  # full throttle
    pos = {-1: bk['x'] + 3, 0: bk['x'] + bk['width'] / 2, 1: bk['x'] + bk['width'] - 3}
    cur = 0; ghost_seen = 0; t0 = time.time(); last_print = -99; prev_lives = 3; deaths = []
    while time.time() - t0 < 270:
        st = await page.evaluate(READ)
        if not st: await page.wait_for_timeout(100); continue
        if st['over']: break
        if st.get('ghost'): ghost_seen += 1
        el = time.time() - t0
        if st['lives'] is not None and st['lives'] < prev_lives:
            deaths.append((round(el, 1), st['L'], st['lap'])); prev_lives = st['lives']
        if el - last_print > 15:
            fps = await page.evaluate("() => new Promise(r => { let n=0; const s=performance.now(); const f=()=>{ n++; if (performance.now()-s<1000) requestAnimationFrame(f); else r(n); }; requestAnimationFrame(f); })")
            print(f"t={el:.0f}s L={st['L']} {st['lap']} lives={st['lives']} rivals={len(st['rv'])} ghost={st['ghost']} fps={fps} ghost_seen={ghost_seen}"); last_print = el
        px = st['px'] if st['px'] is not None else 0.5
        threats = [r for r in st['rv'] if 0.15 < r[1] < 0.8]
        best, bs = px, -1
        for i in range(17):
            cx = 0.1 + i * 0.05
            d = min([abs(cx - r[0]) for r in threats] + [1.0])
            score = min(d, 0.25) - abs(cx - px) * 0.15 - abs(cx - 0.5) * 0.05
            if score > bs: bs, best = score, cx
        want = 1 if best - px > 0.03 else (-1 if best - px < -0.03 else 0)
        if st['dodge']: want = -cur if cur != 0 else 1
        if want != cur:
            await page.mouse.click(pos[want], bk['y'] + bk['height'] / 2); cur = want
        await page.wait_for_timeout(40)
    await page.wait_for_timeout(1200)
    print("ELAPSED", round(time.time() - t0), "deaths", deaths, "ghost_frames_seen", ghost_seen)
    print("GHOST STORE:", await page.evaluate("() => { const r = localStorage.getItem('mee.land.ghost.v1'); if(!r) return null; const d=JSON.parse(r); return {lap: d.bestLap && [d.bestLap.timeMs, d.bestLap.samples.length], race: d.bestRace && [d.bestRace.totalMs, d.bestRace.samples.length, d.bestRace.lapTimes.length]}; }"))
    card = page.locator('[data-testid="land-gameover-card"]')
    print("CARD:", (await card.inner_text())[:900] if await card.count() else "NO CARD", )
    await page.screenshot(path=".screenshots/land_full_race.jpg", quality=40, full_page=False)
except Exception as e:
    print("ERR", e)
print("CONSOLE ERRORS:", errs[:15])
