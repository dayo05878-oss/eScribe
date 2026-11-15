# Air L11/L12 iteration-55 regression harness (bug fixes from iter 54).
# Paste into browser_automation, page_url = <EXPO_PUBLIC_BACKEND_URL>/salihub/air/play, viewport 844x390.
# MODE "natural": L2 coord YES/NO (ANSWER), L9 swarm dwell -> DBG L10 (sprite-clear check), DBG L11,
#                 L11 passive red dwell (jam flicker pulse lengths) then green-seeking bot, natural L12 (no modal), watch touchdown.
# MODE "replay":  DBG L11 -> modal CLEAN CORRIDOR -> game over -> REPLAY (air-replay) -> then same as natural with ANSWER.
# In-page sampler (window.__S, 100ms) records level, purple jam overlay, drone/tracer circle counts, lives.
import re, time
MODE = "natural"; ANSWER = True
GO_RE = re.compile(r"(Touchdown[^\n]*|Debrief[^\n]*|Fuel exhausted[^\n]*)")
logs = []
page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
SAMPLER = """() => { if (window.__S) return; window.__S = [];
 setInterval(() => { const b = document.body.innerText; const m = /LEVEL\\s*(\\d+)\\s*\\/\\s*12/.exec(b); const lv = /LIVES\\s*(\\d+)/.exec(b);
  const purple = Array.from(document.querySelectorAll('div')).some(d => (d.style.backgroundColor||'').includes('124, 58, 237'));
  window.__S.push({t: Math.round(performance.now()), L: m ? +m[1] : null, p: purple, d: document.querySelectorAll('circle[r="10"]').length,
   tr: document.querySelectorAll('circle[r="2.5"]').length, lives: lv ? +lv[1] : null, jam: b.includes('JAMMED'), go: /Touchdown|Debrief|Fuel exhausted/.test(b)}); }, 100); }"""
PROBE = """() => { const hud = document.querySelector('[data-testid="air-l11-hud"]'); let cur = -1, colors = [];
  if (hud && hud.children[1]) Array.from(hud.children[1].children).forEach((c, i) => { const cs = getComputedStyle(c);
    const inner = c.firstElementChild; colors.push(inner ? getComputedStyle(inner).backgroundColor : '?');
    if (parseFloat(cs.borderTopWidth||'0') > 0 && cs.borderTopColor !== 'rgba(0, 0, 0, 0)') cur = i; });
  return {cur, colors}; }"""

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

async def prompts(yes):
    if await cnt("air-coord-prompt"):
        await page.click('[data-testid="air-coord-yes"]' if yes else '[data-testid="air-coord-no"]', force=True); print("  L2 coord ->", "YES" if yes else "NO"); return True
    for t in ("air-mayday-accept", "air-restart-btn"):
        if await cnt(t): await page.click(f'[data-testid="{t}"]', force=True); print("  tapped", t); return True
    return False

async def climb_to(target, yes, l9_dwell=False):
    done2 = False
    for _ in range(30):
        L = await lvl()
        if L == target: return True
        if L == 2 and not done2:
            for _ in range(35):
                if await cnt("air-coord-prompt"): break
                await page.wait_for_timeout(200)
            await prompts(yes); done2 = True; await page.wait_for_timeout(400)
        if L == 9 and l9_dwell:
            await page.wait_for_timeout(8000); await prompts(yes)
            n = await page.evaluate("() => [document.querySelectorAll('circle[r=\"10\"]').length, document.querySelectorAll('circle[r=\"2.5\"]').length]")
            print(f"  L9 after 8s dwell: drones={n[0]} tracers={n[1]}"); l9_dwell = False
        await prompts(yes); await longpress("air-debug-next"); await page.wait_for_timeout(450)
        print(f"  -> level {await lvl()}")
        if await cnt("air-l12-branch-modal"): return "modal"
    return False

def is_green(c):
    m = re.findall(r"\d+", c); return len(m) >= 3 and int(m[1]) > int(m[0]) + 30
def is_red(c):
    m = re.findall(r"\d+", c); return len(m) >= 3 and int(m[0]) > int(m[1]) + 60

async def start():
    await page.set_viewport_size({"width": 844, "height": 390}); await page.wait_for_timeout(5000)
    cta = page.locator('[data-testid="throttle-brief-cta-air"]')
    if await cta.count(): await cta.click(force=True)
    else: await page.get_by_text("TAKE OFF", exact=True).click(force=True)
    await page.wait_for_timeout(6500); await set_slider("mgc-throttle", frac_y=0.98); print("start level:", await lvl())

async def watch_go(tag, maxs=32):
    t0 = time.time(); short = None
    while time.time() - t0 < maxs:
        b = await body(); t = time.time() - t0
        if short is None and ("DRONE ON SHORT FINAL" in b or "GEAR DOWN · DRONE HOT" in b):
            short = t; print(f"  [{tag}] short final +{t:.1f}s badge={'GEAR DOWN · DRONE HOT' in b}")
            await page.screenshot(path=f".screenshots/i55_{tag}_short.jpg", quality=40, full_page=False)
        if await cnt("air-replay"):
            gm = GO_RE.findall(b)[:2]; print(f"  [{tag}] game over +{t:.1f}s: {gm}")
            await page.screenshot(path=f".screenshots/i55_{tag}_over.jpg", quality=40, full_page=False); return True
        await page.wait_for_timeout(500)
    print(f"  [{tag}] no game over in {maxs}s"); return False

async def l11_run():
    print("L11 HUD:", await cnt("air-l11-hud"))
    t0 = time.time(); phase_passive = 9
    await set_slider("mgc-bank-right", frac_x=0.98)  # park at right edge -> passive red dwell
    while time.time() - t0 < 32:
        if await cnt("air-l12-branch-modal"): print("  !! branch modal on natural progression"); return
        L = await lvl()
        if L != 11: print(f"  left L11 -> L{L} at +{time.time()-t0:.1f}s"); return
        if await cnt("air-replay"): print("  died on L11 at", f"+{time.time()-t0:.1f}s"); return
        if time.time() - t0 > phase_passive:
            p = await page.evaluate(PROBE); greens = [i for i, c in enumerate(p["colors"]) if is_green(c)]
            if greens and p["cur"] >= 0 and p["cur"] not in greens:
                tgt = min(greens, key=lambda i: abs(i - p["cur"]))
                await set_slider("mgc-bank-right", frac_x=0.75 if tgt > p["cur"] else 0.25); await page.wait_for_timeout(350)
                await set_slider("mgc-bank-right", frac_x=0.5)
        await page.wait_for_timeout(300)

try:
    await start(); await page.evaluate(SAMPLER)
    if MODE == "replay":
        await climb_to(11, True); await longpress("air-debug-next"); await page.wait_for_timeout(500)
        print("modal:", await cnt("air-l12-branch-modal")); await page.click('[data-testid="air-l12-locked"]', force=True); await page.wait_for_timeout(1000)
        b = await body(); print("preview L12 LOCKED:", "HUD · LOCKED" in b)
        await watch_go("preview")
        await page.click('[data-testid="air-replay"]', force=True); await page.wait_for_timeout(2500)
        cta = page.locator('[data-testid="throttle-brief-cta-air"]')
        if await cta.count(): await cta.click(force=True)
        await page.wait_for_timeout(6500); await set_slider("mgc-throttle", frac_y=0.98); print("after REPLAY level:", await lvl())
    await climb_to(11, ANSWER, l9_dwell=(MODE == "natural"))
    await l11_run()
    await page.wait_for_timeout(800); b = await body()
    print(f"L12 state: L={await lvl()} modal={await cnt('air-l12-branch-modal')} l12hud={await cnt('air-l12-hud')} LOCKED={'HUD · LOCKED' in b} DEGRADED={'HUD · DEGRADED' in b} CORRIDOR={'CORRIDOR · HOLD GLIDE' in b} SIGNAL={'RUNWAY SIGNAL' in b}")
    await page.screenshot(path=f".screenshots/i55_{MODE}_{ANSWER}_l12.jpg", quality=40, full_page=False)
    if await lvl() == 12: await set_slider("mgc-bank-right", frac_x=0.5); await watch_go(f"{MODE}_{ANSWER}")
    S = await page.evaluate("() => window.__S")
    # level transitions: sprite counts in first 3 samples after each change
    for i in range(1, len(S)):
        if S[i]["L"] != S[i-1]["L"] and S[i]["L"]:
            win = S[i:i+4]; print(f"  transition L{S[i-1]['L']}->L{S[i]['L']}: before d={S[i-1]['d']} tr={S[i-1]['tr']} | after d={[w['d'] for w in win]} tr={[w['tr'] for w in win]}")
    l11 = [s for s in S if s["L"] == 11]
    runs, cur = [], 0
    for s in l11:
        if s["p"]: cur += 1
        elif cur: runs.append(cur * 100); cur = 0
    if cur: runs.append(cur * 100)
    print(f"  L11 samples={len(l11)} purple={sum(s['p'] for s in l11)} pulse_ms={runs} lives={sorted(set((s['lives']) for s in l11))}")
    l12 = [s for s in S if s["L"] == 12]
    print(f"  L12 samples={len(l12)} lives_seq={[k for j,k in enumerate([s['lives'] for s in l12]) if j==0 or k!=l12[j-1]['lives']]} max_drones={max([s['d'] for s in l12] or [0])} max_tr={max([s['tr'] for s in l12] or [0])}")
except Exception as e:
    print("ERROR:", e); await page.screenshot(path=".screenshots/i55_err.jpg", quality=40, full_page=False)
print("pageerrors:", logs[:5])
