# Air L12 touchdown headline + single recordRun/voice harness (iteration 58; based on i57). Paste into browser_automation,
# page_url = <EXPO_PUBLIC_BACKEND_URL>/salihub/air/play, viewport 844x390.
# Flow: TAKE OFF -> DBG climb (L2 coord YES/NO = ANSWER) -> L11 natural flight (park right, then green-seek)
# -> natural L12 -> exterior view on -> threat-avoid bot (predicts drones/tracers 1.2s ahead, picks bank) -> watch touchdown.
# MODE "replay": DBG L11 -> modal CLEAN CORRIDOR -> game over -> REPLAY -> then natural progression with ANSWER.
# In SEARCH branch (ANSWER False) the bot parks at x~0.22 before T+14 so the runway does NOT lock (badge check).
import re, time, math
MODE = "natural"; ANSWER = False
logs = []
page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))
GO_RE = re.compile(r"(Touchdown[^\n]*|Debrief[^\n]*)")
LV_RE = re.compile(r"LEVEL\s*(\d+)\s*/\s*12")
SAMPLER = """() => { if (window.__S) return; window.__S = [];
 setInterval(() => { const b = document.body.innerText; const m = /LEVEL\\s*(\\d+)\\s*\\/\\s*12/.exec(b); const lv = /LIVES\\s*(\\d+)/.exec(b);
  const purple = Array.from(document.querySelectorAll('div')).some(d => (d.style.backgroundColor||'').includes('124, 58, 237'));
  window.__S.push({t: Math.round(performance.now()), L: m ? +m[1] : null, p: purple, d: document.querySelectorAll('circle[r="10"]').length,
   tr: document.querySelectorAll('circle[r="2.5"]').length, lives: lv ? +lv[1] : null}); }, 100); }"""
SNAP = """() => { const r = document.querySelector('rect[width="120"]'); let px = null, w = 0, h = 0;
  if (r) { const tr = r.parentNode.getAttribute('transform') || ''; const m = /translate\\(([-\\d.]+)/.exec(tr); if (m) px = +m[1] + 60;
    const bb = r.ownerSVGElement.getBoundingClientRect(); w = bb.width; h = bb.height; }
  const D = Array.from(document.querySelectorAll('circle[r="10"]')).map(c => [+c.getAttribute('cx'), +c.getAttribute('cy')]);
  const T = Array.from(document.querySelectorAll('circle[r="2.5"]')).map(c => [+c.getAttribute('cx'), +c.getAttribute('cy')]);
  const b = document.body.innerText; const lv = /LIVES\\s*(\\d+)/.exec(b);
  return {px, w, h, D, T, lives: lv ? +lv[1] : null, sf: b.includes('DRONE ON SHORT FINAL') || b.includes('GEAR DOWN · DRONE HOT'),
    badge: b.includes('GEAR DOWN · DRONE HOT'), signal: b.includes('RUNWAY SIGNAL'), over: !!document.querySelector('[data-testid="air-replay"]')}; }"""
PROBE = """() => { const hud = document.querySelector('[data-testid="air-l11-hud"]'); let cur = -1, colors = [];
  if (hud && hud.children[1]) Array.from(hud.children[1].children).forEach((c, i) => { const cs = getComputedStyle(c);
    const inner = c.firstElementChild; colors.push(inner ? getComputedStyle(inner).backgroundColor : '?');
    if (parseFloat(cs.borderTopWidth||'0') > 0 && cs.borderTopColor !== 'rgba(0, 0, 0, 0)') cur = i; });
  return {cur, colors}; }"""

HOOK = """() => { if (window.__P) return; window.__P = []; const o = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function() { window.__P.push({t: Math.round(performance.now()), s: (this.currentSrc || this.src || '').split('/').pop()}); return o.apply(this, arguments); }; }"""
STORE = """() => { const r = localStorage.getItem('mee.air.scores.v1'); try { return JSON.parse(r || '[]'); } catch(e) { return r; } }"""
async def go_report(tag):
    await page.wait_for_timeout(2500); b = await body()
    print(f"  [{tag}] HEADLINE: {GO_RE.findall(b)[:3]}")
    print(f"  [{tag}] Mission-complete present: {'Mission complete' in b} | Touchdown present: {'Touchdown' in b}")
    rk = re.findall(r"(★ NEW PERSONAL BEST|#\d+ on your leaderboard|Best: [\d,]+)", b); print(f"  [{tag}] RANK: {rk}")
    P = await page.evaluate("() => window.__P"); wins = [x for x in P if 'debrief_win' in x['s']]
    print(f"  [{tag}] debrief_win plays={len(wins)} {wins} | last plays={[x['s'][:30] for x in P[-4:]]}")
    st = await page.evaluate(STORE); print(f"  [{tag}] STORE runs={len(st) if isinstance(st, list) else st} -> {[(r.get('score'), r.get('maxLevel'), r.get('reason')) for r in st] if isinstance(st, list) else ''}")

async def longpress(tid):
    box = await page.locator(f'[data-testid="{tid}"]').bounding_box()
    await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    await page.mouse.down(); await page.wait_for_timeout(650); await page.mouse.up()

BANKBOX = {}
async def set_slider(tid, frac_x=None, frac_y=None):
    if tid == "mgc-bank-right" and "b" in BANKBOX: box = BANKBOX["b"]
    else:
        box = await page.locator(f'[data-testid="{tid}"]').first.bounding_box()
        if tid == "mgc-bank-right": BANKBOX["b"] = box
    x = box["x"] + box["width"] * (0.5 if frac_x is None else frac_x); y = box["y"] + box["height"] * (0.5 if frac_y is None else frac_y)
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 1, y + 1); await page.mouse.move(x, y); await page.mouse.up()

async def body(): return await page.inner_text("body")
async def lvl():
    m = LV_RE.search(await body()); return int(m.group(1)) if m else None
async def cnt(tid): return await page.locator(f'[data-testid="{tid}"]').count()

async def prompts(yes):
    if await cnt("air-coord-prompt"):
        await page.click('[data-testid="air-coord-yes"]' if yes else '[data-testid="air-coord-no"]', force=True); print("  L2 coord ->", "YES" if yes else "NO"); return True
    for t in ("air-mayday-accept", "air-restart-btn"):
        if await cnt(t): await page.click(f'[data-testid="{t}"]', force=True); print("  tapped", t); return True
    return False

async def climb_to(target, yes):
    done2 = False
    for _ in range(30):
        L = await lvl()
        if L == target: return True
        if L == 2 and not done2:
            for _ in range(35):
                if await cnt("air-coord-prompt"): break
                await page.wait_for_timeout(200)
            await prompts(yes); done2 = True; await page.wait_for_timeout(400)
        await prompts(yes); await longpress("air-debug-next"); await page.wait_for_timeout(450)
        b = await body(); lv = re.search(r"LIVES\s*(\d+)", b)
        print(f"  -> level {await lvl()} lives={lv.group(1) if lv else '?'}")
        if await cnt("air-l12-branch-modal"): return "modal"
    return False

def is_green(c):
    m = re.findall(r"\d+", c); return len(m) >= 3 and int(m[1]) > int(m[0]) + 30

async def start():
    await page.set_viewport_size({"width": 844, "height": 390}); await page.wait_for_timeout(5000)
    cta = page.locator('[data-testid="throttle-brief-cta-air"]')
    if await cta.count(): await cta.click(force=True)
    else: await page.get_by_text("TAKE OFF", exact=True).click(force=True)
    await page.wait_for_timeout(6500); await set_slider("mgc-throttle", frac_y=0.98); print("start level:", await lvl())

async def l11_run():
    t0 = time.time()
    await set_slider("mgc-bank-right", frac_x=0.98)
    while time.time() - t0 < 32:
        L = await lvl()
        if L != 11: print(f"  left L11 -> L{L} at +{time.time()-t0:.1f}s modal={await cnt('air-l12-branch-modal')}"); return
        if await cnt("air-replay"): print(f"  died on L11 at +{time.time()-t0:.1f}s"); return
        if time.time() - t0 > 9:
            p = await page.evaluate(PROBE); greens = [i for i, c in enumerate(p["colors"]) if is_green(c)]
            if greens and p["cur"] >= 0 and p["cur"] not in greens:
                tgt = min(greens, key=lambda i: abs(i - p["cur"]))
                await set_slider("mgc-bank-right", frac_x=0.75 if tgt > p["cur"] else 0.25); await page.wait_for_timeout(350)
                await set_slider("mgc-bank-right", frac_x=0.5)
        await page.wait_for_timeout(300)

def match_vel(cur, prev, dt, px=0, py=0, spd=0):
    out = []
    for (x, y) in cur:
        best = None
        for (a, b) in prev:
            d = math.hypot(x - a, y - b)
            if d < 45 and (best is None or d < best[0]): best = (d, a, b)
        if best: out.append((x, y, (x - best[1]) / dt, (y - best[2]) / dt))
        else:
            m = math.hypot(px - x, py - y) or 1.0; out.append((x, y, (px - x) / m * spd, (py - y) / m * spd))
    return out

async def l12_bot(tag, search):
    if await cnt("air-view-toggle"): await page.click('[data-testid="air-view-toggle"]', force=True); await page.wait_for_timeout(300)
    NL = []; t0 = time.time(); prevD, prevT, pt = [], [], time.time(); cur_b = 0.0; sf_t = None; lives_seq = []; badge_seen = False
    while time.time() - t0 < 32:
        s = await page.evaluate(SNAP); now = time.time(); dt = max(0.05, now - pt); pt = now
        if s["lives"] is not None and (not lives_seq or lives_seq[-1] != s["lives"]): lives_seq.append(s["lives"]); print(f"  [{tag}] lives={s['lives']} at +{now-t0:.1f}s")
        if s["over"]:
            print(f"  [{tag}] loop dt avg={sum(NL)/max(1,len(NL)):.3f}s h={s['h']}"); b = await body(); print(f"  [{tag}] GAME OVER +{now-t0:.1f}s: {GO_RE.findall(b)[:2]}")
            await go_report(tag); await page.screenshot(path=f".screenshots/i58_{tag}_over.jpg", quality=40, full_page=False); return lives_seq, sf_t, badge_seen
        if s["sf"] and sf_t is None:
            sf_t = now - t0; badge_seen = s["badge"]
            print(f"  [{tag}] short final +{sf_t:.1f}s badge={s['badge']} signal_bar={s['signal']} drones={len(s['D'])} tracers={len(s['T'])}")
            await page.screenshot(path=f".screenshots/i58_{tag}_short.jpg", quality=40, full_page=False)
        if s["sf"] and s["badge"]: badge_seen = True
        if s["px"] is None or not s["w"]: await page.wait_for_timeout(150); continue
        w, h, px, py = s["w"], s["h"], s["px"], s["h"] * 0.5
        D = match_vel(s["D"], prevD, dt, px, py, 0.1 * w); T = match_vel(s["T"], prevT, dt, px, py, 0.45 * w); NL.append(dt); prevD, prevT = s["D"], s["T"]
        home = (0.22 if (search and sf_t is None) else 0.5) * w
        best = None
        for b in (-1.0, -0.6, -0.3, 0.0, 0.3, 0.6, 1.0):
            clear = 999.0
            for k in range(1, 13):
                tt = k * 0.1; x = min(0.95 * w, max(0.05 * w, px + b * 0.6 * w * tt))
                for (dx, dy, vx, vy) in D: clear = min(clear, math.hypot(dx + vx * tt - x, dy + vy * tt - py) - 30)
                for (tx, ty, vx, vy) in T: clear = min(clear, math.hypot(tx + vx * tt - x, ty + vy * tt - py) - 20)
            xe = min(0.95 * w, max(0.05 * w, px + b * 0.6 * w * 0.5))
            score = min(clear, 120) - abs(xe - home) * 0.08 - abs(b - cur_b) * 2
            if best is None or score > best[0]: best = (score, b)
        nb = best[1]
        if abs(nb - cur_b) > 0.05:
            await set_slider("mgc-bank-right", frac_x=0.5 + nb * 0.49); cur_b = nb
        await page.wait_for_timeout(60)
    print(f"  [{tag}] no game over in 32s"); return lives_seq, sf_t, badge_seen

try:
    await start(); await page.evaluate(SAMPLER); await page.evaluate(HOOK)
    if MODE == "replay":
        await climb_to(11, True); await longpress("air-debug-next"); await page.wait_for_timeout(500)
        print("modal:", await cnt("air-l12-branch-modal")); await page.click('[data-testid="air-l12-locked"]', force=True); await page.wait_for_timeout(800)
        BANKBOX.clear(); await l12_bot("preview", False)
        await page.click('[data-testid="air-replay"]', force=True); await page.wait_for_timeout(2500)
        cta = page.locator('[data-testid="throttle-brief-cta-air"]')
        if await cta.count(): await cta.click(force=True)
        await page.wait_for_timeout(6500); BANKBOX.clear(); await set_slider("mgc-throttle", frac_y=0.98)
        b = await body(); lv = re.search(r"LIVES\s*(\d+)", b); print("after REPLAY level:", await lvl(), "lives:", lv.group(1) if lv else "?")
    await climb_to(11, ANSWER)
    await l11_run(); await page.wait_for_timeout(600); b = await body()
    print(f"L12 state: L={await lvl()} modal={await cnt('air-l12-branch-modal')} LOCKED={'HUD · LOCKED' in b} DEGRADED={'HUD · DEGRADED' in b} SIGNAL={'RUNWAY SIGNAL' in b}")
    if await lvl() == 12:
        BANKBOX.clear(); res = await l12_bot(f"{MODE}_{ANSWER}", not ANSWER); print("  L12 result lives_seq/sf_t/badge:", res)
    S = await page.evaluate("() => window.__S")
    for i in range(1, len(S)):
        if S[i]["L"] != S[i-1]["L"] and S[i]["L"]:
            win = S[i:i+4]; print(f"  transition L{S[i-1]['L']}->L{S[i]['L']}: before d={S[i-1]['d']} tr={S[i-1]['tr']} | after d={[x['d'] for x in win]} tr={[x['tr'] for x in win]}")
    l11 = [s for s in S if s["L"] == 11]; runs, c = [], 0
    for s in l11:
        if s["p"]: c += 1
        elif c: runs.append(c * 100); c = 0
    if c: runs.append(c * 100)
    print(f"  L11 samples={len(l11)} pulse_ms={runs} lives={sorted(set(s['lives'] for s in l11 if s['lives'] is not None))}")
    l12 = [s for s in S if s["L"] == 12]
    print(f"  L12 samples={len(l12)} max_drones={max([s['d'] for s in l12] or [0])} max_tr={max([s['tr'] for s in l12] or [0])}")
except Exception as e:
    print("ERROR:", e); await page.screenshot(path=".screenshots/i58_err.jpg", quality=40, full_page=False)
print("pageerrors:", logs[:5])
