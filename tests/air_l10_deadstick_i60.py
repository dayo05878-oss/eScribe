# Air L10 "Deadstick" iteration-60 re-verification harness (flicker auto-clear, RESPONSE drain, paid restart).
# Run via browser_automation: page_url=http://localhost:3000/salihub/air/play, viewport 844x390.
#   src=open('/app/tests/air_l10_deadstick_i60.py').read(); ns={}; exec('async def __run(page):\n'+textwrap.indent(src,'    '), ns); await ns['__run'](page)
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
  const flick = !!document.querySelector('[data-testid="air-l10-flicker"]');
  const sa = /SPD\\s*(\\d+)\\s*kt[^A]*ALT\\s*(\\d+)\\s*ft/.exec(b);
  const rp = document.querySelector('[data-testid="air-restart-prompt"]');
  let hud = document.querySelector('[data-testid="air-l10-hud"]'), bw = null, bc = null;
  if (hud) { const fill = hud.children[1] && hud.children[1].firstElementChild; if (fill) { bw = parseFloat(fill.style.width); bc = getComputedStyle(fill).backgroundColor; } }
  window.__S.push({t: Math.round(performance.now()), L: m ? +m[1] : null, flick, rp: !!rp, sub: rp ? rp.innerText.replace(/\\n/g,' | ') : null,
   hud: hud ? hud.innerText.replace(/\\n/g,' | ') : null, bw, bc, lives: lv ? +lv[1] : null, score: sc ? +sc[1].replace(/,/g,'') : null,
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

BAR_JS = """() => { const h = document.querySelector('[data-testid="air-l10-hud"]'); if (!h) return null; const f = h.children[1] && h.children[1].firstElementChild; return f ? [parseFloat(f.style.width), getComputedStyle(f).backgroundColor] : null; }"""
COL = {"rgb(34, 197, 94)": "green", "rgb(245, 158, 11)": "amber", "rgb(220, 38, 38)": "red"}

async def bar_watch(ms):
    out = []; t = time.time()
    while (time.time() - t) * 1000 < ms:
        b = await page.evaluate(BAR_JS)
        if b: out.append((round(b[0]), COL.get(b[1], b[1])))
        await page.wait_for_timeout(40)
    return out

async def pitch_jolt(tag):
    # center -> top snap, hold, then back to center
    box = await page.locator('[data-testid="mgc-pitch"]').first.bounding_box()
    x = box["x"] + box["width"] / 2; yc = box["y"] + box["height"] / 2
    b0 = await page.evaluate(BAR_JS)
    await page.mouse.move(x, yc); await page.mouse.down(); await page.mouse.move(x, box["y"] + 1, steps=1)
    w = await bar_watch(700)
    await page.mouse.move(x, yc, steps=1); await page.mouse.up()
    w2 = await bar_watch(500)
    vals = [v for v, _ in w + w2]
    res = {"before": b0 and round(b0[0]), "min": min(vals) if vals else None, "drop": (round(b0[0]) - min(vals)) if (b0 and vals) else None, "colors": sorted(set(c for _, c in w + w2)), "trace": [v for v, _ in w][:12]}
    print(f"  [{tag}] PITCH JOLT center->top: {res}")
    return res

async def multi_slam(tag):
    # aggressive multi-axis: pitch top<->bottom x3, then bank left<->right x3
    pb = await page.locator('[data-testid="mgc-pitch"]').first.bounding_box()
    bb = await page.locator('[data-testid="mgc-bank-right"]').first.bounding_box()
    b0 = await page.evaluate(BAR_JS)
    px = pb["x"] + pb["width"] / 2
    await page.mouse.move(px, pb["y"] + pb["height"] / 2); await page.mouse.down()
    for _ in range(3):
        await page.mouse.move(px, pb["y"] + 1); await page.wait_for_timeout(40)
        await page.mouse.move(px, pb["y"] + pb["height"] - 1); await page.wait_for_timeout(40)
    await page.mouse.move(px, pb["y"] + pb["height"] / 2); await page.mouse.up()
    by = bb["y"] + bb["height"] / 2
    await page.mouse.move(bb["x"] + bb["width"] / 2, by); await page.mouse.down()
    for _ in range(3):
        await page.mouse.move(bb["x"] + 1, by); await page.wait_for_timeout(40)
        await page.mouse.move(bb["x"] + bb["width"] - 1, by); await page.wait_for_timeout(40)
    await page.mouse.move(bb["x"] + bb["width"] / 2, by); await page.mouse.up()
    w = await bar_watch(1200)
    vals = [v for v, _ in w]
    res = {"before": b0 and [round(b0[0]), COL.get(b0[1], b0[1])], "min": min(vals) if vals else None, "colors": sorted(set(c for _, c in w)), "trace": w[:10]}
    print(f"  [{tag}] MULTI-AXIS SLAM: {res}")
    await page.screenshot(path=f".screenshots/i60_{MAYDAY}_slam.jpg", quality=40, full_page=False)
    return res

try:
    ok = False
    for attempt in range(4):
        if attempt: await page.reload(); await page.wait_for_timeout(1000)
        await start(); await page.evaluate(SAMPLER)
        ok = await climb_to_10()
        if ok: break
        print(f"  attempt {attempt+1} died before L10, retrying")
    print("reached L10:", ok)
    s0 = await last(); t_entry = s0["t"]
    print("L10 entry sample:", s0)
    await page.screenshot(path=f".screenshots/i60_{MAYDAY}_entry.jpg", quality=40, full_page=False)
    jolted = False; slammed = False; relights = []; shot_prompt = False; shot_flick = False; last_relight_el = 0.0
    t0 = time.time()
    while time.time() - t0 < 60:
        s = await last()
        if s["L"] != 10 or s["go"]: break
        el = (s["t"] - t_entry) / 1000
        if s["flick"] and not shot_flick:
            shot_flick = True; await page.screenshot(path=f".screenshots/i60_{MAYDAY}_flicker.jpg", quality=40, full_page=False)
        if not jolted and el > 0.6 and not s["rp"]:
            await pitch_jolt("early"); jolted = True; continue
        if MAYDAY == "accept" and jolted and not slammed and el > 2.6 and not s["rp"]:
            await multi_slam("early"); slammed = True; continue
        if s["rp"]:
            if not shot_prompt:
                await page.screenshot(path=f".screenshots/i60_{MAYDAY}_prompt.jpg", quality=40, full_page=False); shot_prompt = True
            await page.wait_for_timeout(150)
            sb = await last(); sub = sb["sub"] or ""
            paid = "costs 60 pts" in sub
            gate = None
            if paid or (MAYDAY == "accept" and el > 15):  # hold this prompt past 22s to verify the gate holds
                while (await last())["t"] - t_entry < 23500: await page.wait_for_timeout(200)
                g = await last(); gate = {"held_to": round((g["t"] - t_entry) / 1000, 1), "L": g["L"], "rp": g["rp"]}
                print(f"  GATE: {gate}")
                await page.screenshot(path=f".screenshots/i60_{MAYDAY}_gate.jpg", quality=40, full_page=False)
            sb = await last()
            await page.click('[data-testid="air-restart-btn"]', force=True)
            await page.wait_for_timeout(120); sa = await last()
            rec = {"stall_el": round(el, 1), "gap_from_prev_relight": round(el - last_relight_el, 1), "sub": sb["sub"], "hud_before": sb["hud"], "spd_stalled": sb["spd"],
                   "score_before": sb["score"], "score_after": sa["score"], "score_delta": (sa["score"] or 0) - (sb["score"] or 0), "rp_after": sa["rp"], "L_after": sa["L"], "cost_warn": sa["wc"], "gate": gate}
            last_relight_el = (sa["t"] - t_entry) / 1000
            await page.wait_for_timeout(1500); s3 = await last(); rec["spd_+1.6s"] = s3["spd"]; rec["hud_after"] = s3["hud"]
            relights.append(rec); print("  RELIGHT:", rec)
            continue
        await page.wait_for_timeout(100)
    await page.wait_for_timeout(1500)
    fin = await last(); print("final sample:", {k: fin[k] for k in ("L", "l11", "go", "score", "lives")})
    await page.screenshot(path=f".screenshots/i60_{MAYDAY}_after.jpg", quality=40, full_page=False)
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
        print(f"  FLICKER pulses={len(starts)} starts={starts} pulse_ms={runs} max_ms={max([r for r in runs if isinstance(r,int)] or [0])}")
        print(f"  lives seq={[k for j,k in enumerate([x['lives'] for x in l10]) if j==0 or k!=l10[j-1]['lives']]} first5 d={[x['d'] for x in l10[:5]]} tr={[x['tr'] for x in l10[:5]]} hud_present={all(x['hud'] is not None for x in l10[:-1])}")
        print(f"  bar min(sampler)={min([x['bw'] for x in l10 if x['bw'] is not None] or [None])} colors={sorted(set(COL.get(x['bc'], x['bc']) for x in l10 if x['bc']))}")
        print(f"  hud seq={[k for j,k in enumerate([x['hud'] for x in l10]) if j==0 or k!=l10[j-1]['hud']][:8]}")
        prev9 = [x for x in S if x["L"] == 9]
        if prev9: print(f"  lives at L9 exit={prev9[-1]['lives']} at L10 entry={l10[0]['lives']}")
        after = [x for x in S if x["L"] == 11]
        if after: print(f"  L11 handoff at L10+{(after[0]['t']-ts0)/1000:.1f}s l11hud={any(x['l11'] for x in after[:10])} flick_on_L11={any(x['flick'] for x in after)}")
except Exception as e:
    print("ERROR:", e); await page.screenshot(path=f".screenshots/i60_{MAYDAY}_err.jpg", quality=40, full_page=False)
print("logs:", logs[:10])
