# Air L10 "Deadstick" iteration-59 verification harness.
# Run via browser_automation: page_url=http://localhost:3000/salihub/air/play, viewport 844x390.
#   src=open('/app/tests/air_l10_deadstick_i59.py').read(); ns={}; exec('async def __run(page):\n'+textwrap.indent(src,'    '), ns); await ns['__run'](page)
# Set MAYDAY ("accept"|"decline") and COORD (True=YES / False=NO at L2) at top.
# In-page sampler (window.__S, 100ms): level, red flicker overlay, restart prompt + sub text, RESPONSE bar width,
# HUD sub text, warning banners, lives, score, drone/tracer circle counts.
import re, time
MAYDAY = globals().get("MAYDAY_MODE", "decline"); COORD = globals().get("COORD_MODE", False)
logs = []
page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
page.on("console", lambda m: logs.append(f"console.{m.type}: {m.text[:160]}") if m.type in ("error", "warning") else None)
SAMPLER = """() => { if (window.__S) return; window.__S = [];
 setInterval(() => { const b = document.body.innerText; const m = /LEVEL\\s*(\\d+)\\s*\\/\\s*12/.exec(b); const lv = /LIVES\\s*(\\d+)/i.exec(b);
  const sc = /SCORE\\s*([\\d,]+)/i.exec(b);
  const flick = Array.from(document.querySelectorAll('div')).some(d => getComputedStyle(d).backgroundColor === 'rgba(220, 38, 38, 0.22)');
  const sa = /SPD\\s*(\\d+)\\s*kt[^A]*ALT\\s*(\\d+)\\s*ft/.exec(b);
  const rp = document.querySelector('[data-testid="air-restart-prompt"]');
  let hud = null, bw = null;
  for (const d of document.querySelectorAll('div')) { const f = d.firstElementChild; if (f && f.innerText === 'RESPONSE' && d.children.length === 3) { hud = d; break; } }
  if (hud) { const fill = hud.children[1].firstElementChild; bw = fill ? parseFloat(fill.style.width) : null; }
  window.__S.push({t: Math.round(performance.now()), L: m ? +m[1] : null, flick, rp: !!rp, sub: rp ? rp.innerText.replace(/\\n/g,' | ') : null,
   hud: hud ? hud.innerText.replace(/\\n/g,' | ') : null, bw, lives: lv ? +lv[1] : null, score: sc ? +sc[1].replace(/,/g,'') : null,
   spd: sa ? +sa[1] : null, alt: sa ? +sa[2] : null, wf: b.includes('AVIONICS FLICKER'), we: b.includes('ENGINE OUT · RESTART'), wr: b.includes('ENGINE RELIT'), wc: b.includes('RESTART COST'), wt: b.includes('THROTTLE FLOOR'),
   d: document.querySelectorAll('circle[r="10"]').length, tr: document.querySelectorAll('circle[r="2.5"]').length,
   l11: !!document.querySelector('[data-testid="air-l11-hud"]'), go: !!document.querySelector('[data-testid="air-replay"]')}); }, 100); }"""

async def longpress(tid):
    box = await page.locator(f'[data-testid="{tid}"]').bounding_box()
    await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    await page.mouse.down(); await page.wait_for_timeout(650); await page.mouse.up()

async def set_slider(tid, frac_x=None, frac_y=None):
    box = await page.locator(f'[data-testid="{tid}"]').first.bounding_box()
    x = box["x"] + box["width"] * (0.5 if frac_x is None else frac_x); y = box["y"] + box["height"] * (0.5 if frac_y is None else frac_y)
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 1, y + 1); await page.mouse.move(x, y); await page.mouse.up()

async def body(): return await page.inner_text("body")
async def lvl():
    m = re.search(r"LEVEL\s*(\d+)\s*/\s*12", await body()); return int(m.group(1)) if m else None
async def cnt(tid): return await page.locator(f'[data-testid="{tid}"]').count()
async def last(): return await page.evaluate("() => window.__S[window.__S.length-1]")

async def start():
    await page.set_viewport_size({"width": 844, "height": 390})
    for _ in range(60):
        if await page.evaluate("() => (document.querySelector('#root')||{innerText:''}).innerText.length > 10"): break
        await page.wait_for_timeout(250)
    await page.wait_for_timeout(3000)
    cta = page.locator('[data-testid="throttle-brief-cta-air"]')
    if await cta.count(): await cta.click(force=True)
    elif await page.get_by_text("TAKE OFF", exact=True).count(): await page.get_by_text("TAKE OFF", exact=True).click(force=True)
    else: print("  (no TAKE OFF primer — auto-started)")
    await page.wait_for_timeout(6500); await set_slider("mgc-throttle", frac_y=0.98); print("start level:", await lvl())

async def climb_to_10():
    for _ in range(25):
        L = await lvl()
        if L == 10: return True
        if L == 2:
            for _ in range(80):
                if await cnt("air-coord-prompt"): break
                await page.wait_for_timeout(200)
            if await cnt("air-coord-prompt"):
                await page.click('[data-testid="air-coord-yes"]' if COORD else '[data-testid="air-coord-no"]', force=True); print("  L2 coord ->", COORD)
            else: print("  !! L2 coord prompt never appeared")
            await page.wait_for_timeout(500)
        if L == 8:
            for i in range(40):  # weave bank while waiting so L8 bandits don't drain lives
                if await cnt("air-mayday-prompt"): break
                await set_slider("mgc-bank-right", frac_x=0.15 if i % 2 else 0.85); await page.wait_for_timeout(120)
            await set_slider("mgc-bank-right", frac_x=0.5)
            if await cnt("air-mayday-prompt"):
                await page.click(f'[data-testid="air-mayday-{MAYDAY}"]', force=True); print("  L8 mayday ->", MAYDAY)
            else: print("  !! L8 mayday prompt never appeared")
            if globals().get("FAST_L9"):  # chain L8->L9->L10 inside L9's 1s invuln window
                await page.wait_for_timeout(100); await longpress("air-debug-next"); await page.wait_for_timeout(60)
                s = await last(); print(f"  L9 (fast) drones={s['d']} tracers={s['tr']} lives={s['lives']} L={s['L']}")
                await longpress("air-debug-next"); await page.wait_for_timeout(300); continue
            await page.wait_for_timeout(500)
        if L == 9:
            for _ in range(8):  # brief dwell so L9 sprites exist when jumping to L10
                s = await last()
                if (s["d"] + s["tr"]) >= 1 or s["go"]: break
                await page.wait_for_timeout(150)
            s = await last(); print(f"  L9 before jump: drones={s['d']} tracers={s['tr']} lives={s['lives']} go={s['go']}")
            if s["go"]: return False
        await longpress("air-debug-next"); await page.wait_for_timeout(450)
        s = await last(); print(f"  -> level {await lvl()} lives={s['lives']} score={s['score']}")
        if s["go"]: print("  !! game over during climb"); return False
    return False

async def pitch_jolt(tag):
    box = await page.locator('[data-testid="mgc-pitch"]').first.bounding_box()
    x = box["x"] + box["width"] / 2; yc = box["y"] + box["height"] / 2
    b0 = await last()
    await page.mouse.move(x, yc); await page.mouse.down(); await page.mouse.move(x, box["y"] + 2, steps=2)
    samples = []
    for _ in range(8):
        await page.wait_for_timeout(150); s = await last(); samples.append((s["bw"] and round(s["bw"]), s["alt"], s["spd"]))
    await page.mouse.move(x, yc, steps=2); await page.mouse.up()
    print(f"  [{tag}] pitch jolt: before bar/alt/spd={b0['bw']}/{b0['alt']}/{b0['spd']} during(bar,alt,spd)={samples}")

try:
    ok = False
    for attempt in range(4):
        if attempt: await page.reload(); await page.wait_for_timeout(1000)
        await start(); await page.evaluate(SAMPLER)
        ok = await climb_to_10()
        if ok: break
        print(f"  attempt {attempt+1} died before L10, retrying")
    print("reached L10:", ok)
    s0 = await last(); t_entry = s0["t"]; entry_body = await body()
    print("L10 entry sample:", s0)
    print("L10 body text:", entry_body.replace("\n", " | ")[:700])
    await page.screenshot(path=".screenshots/i59_l10_entry.jpg", quality=40, full_page=False)
    jolted = False; relights = []; shot_prompt = False; post_relight_jolt = False
    t0 = time.time()
    while time.time() - t0 < 75:
        s = await last()
        if s["L"] != 10 or s["go"]: break
        el = (s["t"] - t_entry) / 1000
        if s["flick"] and not globals().get("_sf"):
            globals()["_sf"] = 1; await page.screenshot(path=f".screenshots/i59_{MAYDAY}_flicker.jpg", quality=40, full_page=False)
        if not jolted and el > 3 and not s["rp"]:
            await pitch_jolt("pre-stall"); jolted = True
        if s["rp"]:
            if not shot_prompt:
                await page.screenshot(path=f".screenshots/i59_{MAYDAY}_prompt.jpg", quality=40, full_page=False); shot_prompt = True
            await page.wait_for_timeout(1200)  # verify gate holds while prompt is open
            if relights and (await last())["t"] - t_entry > 14000:
                while (await last())["t"] - t_entry < 24000: await page.wait_for_timeout(200)
                g = await last(); print(f"  GATE: prompt held to L10+{(g['t']-t_entry)/1000:.1f}s -> L={g['L']} rp={g['rp']} l11hud={g['l11']}")
            sb = await last()
            await page.click('[data-testid="air-restart-btn"]', force=True)
            await page.wait_for_timeout(150); sa = await last()
            if not post_relight_jolt:
                await pitch_jolt("lockout"); post_relight_jolt = True  # ~1.2s jolt, overlaps the 1.2s lockout
            else: await page.wait_for_timeout(1200)
            await page.wait_for_timeout(1300); s3 = await last()
            relights.append({"spd_stalled": sb["spd"], "alt_before": sb["alt"], "alt_after": sa["alt"], "spd_+3s": s3["spd"], "el": round((sb["t"] - t_entry) / 1000, 1), "sub": sb["sub"], "score_before": sb["score"], "score_after": sa["score"], "rp_after": sa["rp"], "hud_after": sa["hud"]})
            print("  RELIGHT:", relights[-1])
        await page.wait_for_timeout(150)
    await page.wait_for_timeout(1500)
    fin = await last(); print("final sample:", fin)
    await page.screenshot(path=f".screenshots/i59_{MAYDAY}_after.jpg", quality=40, full_page=False)
    S = await page.evaluate("() => window.__S")
    l10 = [x for x in S if x["L"] == 10]
    if l10:
        ts0 = l10[0]["t"]
        stalls = [round((x["t"] - ts0) / 1000, 1) for j, x in enumerate(l10) if x["rp"] and (j == 0 or not l10[j-1]["rp"])]
        runs, cur, starts = [], 0, []
        for j, x in enumerate(l10):
            if x["flick"]:
                if cur == 0: starts.append(round((x["t"] - ts0) / 1000, 1))
                cur += 1
            elif cur: runs.append(cur * 100); cur = 0
        if cur: runs.append(f"{cur*100}(open)")
        print(f"L10 samples={len(l10)} dur={(l10[-1]['t']-ts0)/1000:.1f}s stalls_at={stalls}")
        print(f"  flicker starts={starts} pulse_ms={runs} warn_flicker_seen={any(x['wf'] for x in l10)} warn_engine_out_seen={any(x['we'] for x in l10)} relit_seen={any(x['wr'] for x in l10)} cost_seen={any(x['wc'] for x in l10)} throttle_floor_warn_at={[round((x['t']-ts0)/1000,1) for j,x in enumerate(l10) if x['wt'] and (j==0 or not l10[j-1]['wt'])]}")
        print(f"  lives seq={[k for j,k in enumerate([x['lives'] for x in l10]) if j==0 or k!=l10[j-1]['lives']]} first5 d={[x['d'] for x in l10[:5]]} tr={[x['tr'] for x in l10[:5]]}")
        print(f"  hud seq={[k for j,k in enumerate([x['hud'] for x in l10]) if j==0 or k!=l10[j-1]['hud']][:8]}")
        print(f"  bar min={min([x['bw'] for x in l10 if x['bw'] is not None] or [None])}")
        prev9 = [x for x in S if x["L"] == 9]
        if prev9: print(f"  lives at L9 exit={prev9[-1]['lives']} at L10 entry={l10[0]['lives']}")
        after = [x for x in S if x["L"] == 11]
        if after: print(f"  L11 handoff at L10+{(after[0]['t']-ts0)/1000:.1f}s l11hud={after[min(5,len(after)-1)]['l11']} flick_on_L11={any(x['flick'] for x in after)}")
except Exception as e:
    print("ERROR:", e); await page.screenshot(path=".screenshots/i59_err.jpg", quality=40, full_page=False)
print("logs:", logs[:8])
