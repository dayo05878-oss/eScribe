# Land iter-43 polish regression — paste body into browser_automation (page provided). 844x390.
# Checks: ghost (land-ghost-car) renders in BOTH views, 'Caught air' logged <=1 in debrief,
# compact card layout (footer buttons + LAPS/BEST LAP/rank visible w/o scroll), rematch resets HUD + lap counter.
import time
BASE = "http://localhost:3000"
errs = []
page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
page.on("pageerror", lambda e: errs.append("PAGEERR " + str(e)))
await page.set_viewport_size({"width": 844, "height": 390})
READ = """() => {
  const surf = document.querySelector('[data-testid="mgc-play-surface"] svg');
  if (!surf) return null;
  const sb = surf.getBoundingClientRect();
  const me = surf.querySelector('rect[width="36"][height="14"][fill="#15803D"]');
  const mb = me ? me.getBoundingClientRect() : null;
  const rv = Array.from(surf.querySelectorAll('rect[width="28"][height="40"]')).map(r => { const b=r.getBoundingClientRect();
     return [(b.left + b.width/2 - sb.left)/sb.width, (b.top - sb.top)/sb.height]; });
  const t = document.body.innerText;
  const lv = t.match(/LIVES\\s*(\\d+)/), L = t.match(/LEVEL\\s*(\\d+)/), S = t.match(/SCORE\\s*(\\d+)/), lap = t.match(/(LAP \\d+\\/\\d+|WARM-UP)/);
  const vt = document.querySelector('[data-testid="land-view-toggle"]');
  return { px: mb ? (mb.left + mb.width/2 - sb.left)/sb.width : null, rv, lives: lv && +lv[1], L: L && +L[1], S: S && +S[1], lap: lap && lap[1],
           dodge: t.includes('DODGE NOW'), ghostTid: !!document.querySelector('[data-testid="land-ghost-car"]'),
           ghostFill: !!surf.querySelector('rect[fill="#86EFAC"]'), toggle: vt ? vt.innerText : null,
           over: !!document.querySelector('[data-testid="land-gameover-card"]') };
}"""
CARDPOS = """() => { const card=document.querySelector('[data-testid="land-gameover-card"]'); if(!card) return null;
  const cb=card.getBoundingClientRect(); const out={card:[Math.round(cb.top),Math.round(cb.bottom)]};
  const f=document.querySelector('[data-testid="land-gameover-rematch"]').parentElement.getBoundingClientRect(); out.footerTop=Math.round(f.top);
  const leaves=[...card.querySelectorAll('div')].filter(d=>d.childElementCount===0);
  for (const lbl of ['LAPS','BEST LAP','BEST MOMENTS','LEVEL BREAKDOWN']) { const e=leaves.find(d=>d.textContent.trim()===lbl); out[lbl]=e?[Math.round(e.getBoundingClientRect().top),Math.round(e.getBoundingClientRect().bottom)]:null; }
  const rk=leaves.find(d=>/leaderboard|PERSONAL BEST/.test(d.textContent));
  if(rk){ const p=rk.parentElement.getBoundingClientRect(); out.rankBadge=[Math.round(p.top),Math.round(p.bottom),rk.textContent]; }
  for (const id of ['land-gameover-rematch','land-gameover-replay','land-gameover-exit']) { const b=document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect(); out[id]=[Math.round(b.top),Math.round(b.bottom),Math.round(b.width)]; }
  return out; }"""

async def bot_run(label, max_s=230):
    thr = await page.locator('[data-testid="mgc-throttle"]').bounding_box()
    bk = await page.locator('[data-testid="mgc-bank-left"]').bounding_box()
    await page.mouse.click(thr['x'] + 5, thr['y'] + 3)
    pos = {-1: bk['x'] + 3, 0: bk['x'] + bk['width'] / 2, 1: bk['x'] + bk['width'] - 3}
    cur = 0; t0 = time.time(); last = -99; ext_until = 0; next_ext = 0
    g = {"cockpit_tid": 0, "cockpit_fill": 0, "ext_tid": 0, "ext_fill": 0, "ext_frames": 0}
    first_lap_t = None; l3_t = None; laps_log = []
    while time.time() - t0 < max_s:
        st = await page.evaluate(READ)
        if not st: await page.wait_for_timeout(100); continue
        if st['over']: break
        el = time.time() - t0
        if st['L'] == 3 and l3_t is None: l3_t = el
        if st['lap'] and st['lap'] not in [x[1] for x in laps_log]: laps_log.append((round(el, 1), st['lap']))
        if first_lap_t is None and st['lap'] and st['lap'].startswith('LAP 1/'): first_lap_t = el
        ext = st['toggle'] == 'COCKPIT'  # button shows the view you'd switch TO
        if ext:
            g['ext_frames'] += 1; g['ext_tid'] += st['ghostTid']; g['ext_fill'] += st['ghostFill']
        else:
            g['cockpit_tid'] += st['ghostTid']; g['cockpit_fill'] += st['ghostFill']
        # once ghost seen in cockpit, flip to EXTERIOR for ~2.5s every ~12s
        if not ext and g['cockpit_tid'] > 0 and el > next_ext:
            await page.click('[data-testid="land-view-toggle"]', force=True); ext_until = el + 2.5; next_ext = el + 12
        elif ext and el > ext_until:
            await page.click('[data-testid="land-view-toggle"]', force=True)
        if el - last > 15:
            print(f"[{label}] t={el:.0f}s L={st['L']} {st['lap']} S={st['S']} lives={st['lives']} view={'EXT' if ext else 'CKP'} ghost={g}"); last = el
        px = st['px'] if st['px'] is not None else 0.5
        threats = [r for r in st['rv'] if 0.15 < r[1] < 0.8]
        best, bs = px, -1
        for i in range(17):
            cx = 0.1 + i * 0.05
            d = min([abs(cx - r[0]) for r in threats] + [1.0])
            sc = min(d, 0.25) - abs(cx - px) * 0.15 - abs(cx - 0.5) * 0.05
            if sc > bs: bs, best = sc, cx
        want = 1 if best - px > 0.03 else (-1 if best - px < -0.03 else 0)
        if st['dodge']: want = -cur if cur != 0 else 1
        if want != cur:
            await page.mouse.click(pos[want], bk['y'] + bk['height'] / 2); cur = want
        await page.wait_for_timeout(40)
    print(f"[{label}] END t={time.time()-t0:.0f}s L3_at={l3_t and round(l3_t,1)} first 'LAP 1' at={first_lap_t and round(first_lap_t,1)} laps={laps_log[:6]} ghost={g}")
    return l3_t, first_lap_t

try:
    # Seed a stored best-lap ghost so the ghost renders from the first counted lap.
    await page.goto(BASE + "/salihub/land", wait_until="networkidle")
    await page.evaluate("""() => { const s=[]; for(let t=0;t<=12000;t+=100) s.push({t, x:0.3+0.4*Math.abs(Math.sin(t/1500))});
        localStorage.setItem('mee.land.ghost.v1', JSON.stringify({bestLap:{timeMs:12000, samples:s}, bestRace:null})); }""")
    await page.reload(wait_until="networkidle")
    await page.wait_for_timeout(2000)
    await page.click('[data-testid="salihub-play-land"]', force=True)
    await page.wait_for_timeout(1000)
    await bot_run("RUN1")
    await page.wait_for_timeout(1200)
    card = page.locator('[data-testid="land-gameover-card"]')
    if await card.count():
        txt = await card.inner_text()
        print("CARD:", txt.replace("\n", " | ")[:700])
        print("Caught-air count in visible card moments:", txt.count("Caught air on the straight"))
        print("CARD POS:", await page.evaluate(CARDPOS))
        st0 = await page.evaluate(READ)
        print("HUD at game-over:", f"L={st0['L']} S={st0['S']} lives={st0['lives']}")
        await page.screenshot(path=".screenshots/iter43_card.jpg", quality=40, full_page=False)
        await page.click('[data-testid="land-gameover-rematch"]', force=True)
        await page.wait_for_timeout(500)
        st = await page.evaluate(READ)
        print("AFTER REMATCH:", f"L={st['L']} S={st['S']} lives={st['lives']} lap={st['lap']} over={st['over']}")
        await bot_run("RUN2", max_s=40)
    else:
        print("NO GAME-OVER CARD within time budget")
except Exception as e:
    print("ERR", e)
print("CONSOLE ERRORS:", errs[:15])
