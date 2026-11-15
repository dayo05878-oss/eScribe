# Baby Basha Germ iteration 86 - L12 homer single-hit check + boss HP-pip occlusion check (L6/L12).
# Needs temporary instrumentation after `const s = stateRef.current;` in runTick:
#   (globalThis as any).__BBG = { box, germsRef, levelRef, livesRef, levelElapsedRef, rushChargeRef, rushActiveRef, bossRef };
# Replace __MODE__ ("ignore" | "passive" | "aim"), __LEVEL__ (6 or 12), __URL__ before pasting into browser_automation.
import random, time
MODE = "__MODE__"
LEVEL = __LEVEL__
URL = "__URL__"
BANK_X0, BANK_W, BANK_Y = 654, 180, 361
THR_TOP, THR_BOT = (717, 154), (717, 331)
STATE_JS = """()=>{const B=globalThis.__BBG;if(!B)return null;return {w:B.box.w,h:B.box.h,
 g:B.germsRef.current.map(g=>[g.x,g.y,g.kind,g.vx,g.age,g.id,g.tier]),lv:B.levelRef.current,lives:B.livesRef.current,
 t:B.levelElapsedRef.current,shop:!!document.querySelector('[data-testid="bbg-shop"]'),
 over:!!document.querySelector('[data-testid="bbg-gameover"]'),
 boss:B.bossRef.current?{x:B.bossRef.current.x,hp:B.bossRef.current.hp}:null}}"""
# Pip occlusion: pips are SVG circles filled #FBBF24/#4B5563 with r=3 (L6) / r=4 (L12) in top 30% of the svg.
PIP_JS = """(r)=>{const out=[];document.querySelectorAll('circle').forEach(c=>{const f=c.getAttribute('fill');
 if(c.getAttribute('r')!==String(r)||(f!=='#FBBF24'&&f!=='#4B5563'))return;const b=c.getBoundingClientRect();
 const svg=c.ownerSVGElement.getBoundingClientRect();if(b.top>svg.top+svg.height*0.3)return;
 const cx=b.left+b.width/2,cy=b.top+b.height/2;const el=document.elementFromPoint(cx,cy);
 const vis=el&&(el===c||el.tagName==='circle'||el.closest('svg')===c.ownerSVGElement);
 out.push([Math.round(cx),Math.round(cy),vis?1:0,el?(el.tagName+':'+(el.textContent||'').slice(0,14)):'none']);});return out;}"""
errs = []
page.on("pageerror", lambda e: errs.append(str(e)))
page.on("console", lambda m: errs.append("console.error: " + m.text) if m.type == "error" else None)
try:
    await page.set_viewport_size({"width": 844, "height": 390})
    await page.goto(URL)
    await page.wait_for_selector('[data-testid="throttle-brief-cta-bonus"]', timeout=30000)
    await page.click('[data-testid="throttle-brief-cta-bonus"]', force=True)
    await page.wait_for_timeout(1500)
    for i in range(LEVEL - 1):
        await page.hover('[data-testid="bbg-debug-next"]')
        await page.mouse.down(); await page.wait_for_timeout(700); await page.mouse.up()
        await page.wait_for_timeout(500)
    st = await page.evaluate(STATE_JS)
    print(f"start lv={st['lv']} lives={st['lives']} w={st['w']} h={st['h']}")
    pip_r = 4 if LEVEL == 12 else 3
    wall0 = time.time(); prev = st; prev_lives = st["lives"]; lives0 = st["lives"]
    homers = {}  # id -> dict(spawn, hits, gone)
    losses = []; hp_trace = []; prev_hp = st["boss"]["hp"] if st["boss"] else None
    pip_samples = 0; pip_hidden = []; pip_y = set(); bx_range = [9999, -1]
    shot_homer = False; next_t = 0; frames0 = None
    fps_js = "()=>new Promise(r=>{let n=0;const t0=performance.now();function f(){n++;if(performance.now()-t0<1000)requestAnimationFrame(f);else r(n)}requestAnimationFrame(f)})"
    fps = []
    while time.time() - wall0 < 110:
        st = await page.evaluate(STATE_JS)
        if not st: print("nostate"); break
        if st["over"]:
            print(f"GAME OVER t={prev['t']:.1f}:", (await page.inner_text('[data-testid="bbg-gameover"]'))[:160].replace("\n", " | ")); break
        if st["shop"] or st["lv"] != LEVEL:
            print(f"L{LEVEL} CLEARED t={prev['t']:.1f}s lives_lost={lives0 - prev_lives}"); break
        w, h = st["w"], st["h"]
        ids_now = {g[5] for g in st["g"]}
        for g in st["g"]:
            if g[2] == "sneeze-cloud" and g[6] == 1 and g[5] not in homers:
                homers[g[5]] = {"spawn": round(st["t"] - g[4], 1), "hits": 0, "gone": None}
        if st["lives"] < prev_lives:
            # who was removed between prev and now, near the baby?
            removed = [g for g in prev["g"] if g[5] not in ids_now and (g[0]-w/2)**2 + (g[1]-h*0.82)**2 < 70**2]
            tag = []
            for g in removed:
                if g[5] in homers: homers[g[5]]["hits"] += 1; tag.append(("HOMER", g[5]))
                else: tag.append((g[2], g[5]))
            # a homer still alive inside radius after a hit = bug
            still = [g[5] for g in st["g"] if g[5] in homers and (g[0]-w/2)**2 + (g[1]-h*0.82)**2 < 36**2]
            losses.append((round(st["t"], 1), prev_lives - st["lives"], tag, "homer_still_in_zone=" + str(still)))
            prev_lives = st["lives"]
        for hid, hv in homers.items():
            if hv["gone"] is None and hid not in ids_now: hv["gone"] = round(st["t"], 1)
        if st["boss"]:
            bx_range = [min(bx_range[0], round(st["boss"]["x"])), max(bx_range[1], round(st["boss"]["x"]))]
            if st["boss"]["hp"] != prev_hp: hp_trace.append((round(st["t"], 1), st["boss"]["hp"])); prev_hp = st["boss"]["hp"]
        if int(st["t"] * 2) != int(prev["t"] * 2):
            pips = await page.evaluate(PIP_JS, pip_r); pip_samples += 1
            for p in pips:
                pip_y.add(p[1])
                if not p[2]: pip_hidden.append((round(st["t"], 1), p[0], p[1], p[3]))
        if not shot_homer and any(g[6] == 1 and g[2] == "sneeze-cloud" and g[4] > 1.0 for g in st["g"]):
            await page.screenshot(path="/tmp/bbg86_homer.png", quality=40, full_page=False); shot_homer = True
        if int(st["t"]) in (3, 12) and int(prev["t"]) != int(st["t"]):
            await page.screenshot(path=f"/tmp/bbg86_top_{int(st['t'])}.png", quality=60, clip={"x": 200, "y": 60, "width": 444, "height": 90})
            pills = await page.evaluate("""()=>{const svg=document.querySelector('circle[fill="#FBBF24"],circle[fill="#4B5563"]').ownerSVGElement.getBoundingClientRect();const o=[];document.querySelectorAll('div').forEach(d=>{const cs=getComputedStyle(d);const b=d.getBoundingClientRect();
              if(cs.backgroundColor!=='rgba(0, 0, 0, 0)'&&parseFloat(cs.borderTopLeftRadius)>=10&&b.top>=svg.top&&b.top<svg.top+60&&b.width<300&&b.left>svg.left)o.push([Math.round(b.left),Math.round(b.top),Math.round(b.right),Math.round(b.bottom),(d.innerText||'').replace(/\\n/g,' ').slice(0,20)]);});return {svgTop:Math.round(svg.top),pills:o};}""")
            print("HUD pills:", pills)
        if len(fps) < 2 and st["t"] > 15 * (len(fps) + 1):
            fps.append(await page.evaluate(fps_js))
        prev = st
        if MODE == "passive":
            if next_t == 0: await page.mouse.click(BANK_X0 + 2, BANK_Y); next_t = 1
            await page.wait_for_timeout(100); continue
        if st["t"] < next_t: await page.wait_for_timeout(20); continue
        next_t = st["t"] + 0.3
        cands = st["g"]
        if MODE == "ignore": cands = [g for g in cands if not (g[2] == "sneeze-cloud" and g[6] == 1)]
        tx = None
        if cands: tx = min(cands, key=lambda g: abs(g[0] - w / 2))[0] + random.gauss(0, 15)
        elif st["boss"]: tx = st["boss"]["x"]
        if tx is not None:
            await page.mouse.click(BANK_X0 + BANK_W * max(0, min(w, tx)) / w, BANK_Y)
        await page.mouse.click(*THR_TOP); await page.wait_for_timeout(40)
        await page.mouse.click(*THR_BOT); await page.wait_for_timeout(30)
    print("homers:", homers)
    print("losses:", losses)
    print("hp_trace:", hp_trace[:30], "boss_x_range:", bx_range)
    print(f"pip samples={pip_samples} pip_y={sorted(pip_y)} hidden_count={len(pip_hidden)} hidden_first={pip_hidden[:8]}")
    print("fps:", fps)
    body = await page.inner_text("body")
    if "whole house" in body: print("DEBRIEF: 'whole house' present")
    await page.screenshot(path="/tmp/bbg86_end.png", quality=40, full_page=False)
    print("errors:", errs[:5])
except Exception as e:
    print("ERROR", e, "errors:", errs[:5])
    await page.screenshot(path="/tmp/bbg86_err.png", quality=40, full_page=False)
