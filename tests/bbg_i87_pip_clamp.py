# Baby Basha Germ iteration 87 - boss HP-pip clamp check (L6 r=3 x16, L12 r=4 x12) vs HUD pills / trophy chip column.
# Needs temporary instrumentation after `const s = stateRef.current;` in runTick:
#   (globalThis as any).__BBG = { box, germsRef, levelRef, livesRef, levelElapsedRef, rushChargeRef, rushActiveRef, bossRef };
# Replace __LEVEL__ (6 or 12) and __URL__ before pasting into browser_automation.
# Phase A: forced sweep of bossRef.current.x across [0, w]; Phase B: natural play (aim bot) with geometric sampling.
import time
LEVEL = __LEVEL__
URL = "__URL__"
BANK_X0, BANK_W, BANK_Y = 654, 180, 361
THR_TOP, THR_BOT = (717, 154), (717, 331)
STATE_JS = """()=>{const B=globalThis.__BBG;if(!B)return null;return {w:B.box.w,h:B.box.h,
 g:B.germsRef.current.map(g=>[g.x,g.y,g.kind]),lv:B.levelRef.current,lives:B.livesRef.current,t:B.levelElapsedRef.current,
 shop:!!document.querySelector('[data-testid="bbg-shop"]'),over:!!document.querySelector('[data-testid="bbg-gameover"]'),
 boss:B.bossRef.current?{x:B.bossRef.current.x,hp:B.bossRef.current.hp}:null}}"""
# Geometric: pip circle rects vs. opaque HUD boxes (non-svg divs with bg, overlapping svg top 35%)
GEO_JS = """(r)=>{const pips=[];let svgEl=null;document.querySelectorAll('circle').forEach(c=>{const f=c.getAttribute('fill');
 if(c.getAttribute('r')!==String(r)||(f!=='#FBBF24'&&f!=='#4B5563'))return;const b=c.getBoundingClientRect();
 const s=c.ownerSVGElement.getBoundingClientRect();if(b.top>s.top+s.height*0.3)return;svgEl=c.ownerSVGElement;pips.push(b);});
 if(!svgEl)return {n:0};const s=svgEl.getBoundingClientRect();const huds=[];
 document.querySelectorAll('div').forEach(d=>{if(d.contains(svgEl))return;const cs=getComputedStyle(d);
  if(cs.backgroundColor==='rgba(0, 0, 0, 0)'&&parseFloat(cs.borderTopWidth||0)===0)return;const b=d.getBoundingClientRect();
  if(b.width===0||b.width>320||b.bottom<s.top||b.top>s.top+s.height*0.35||b.right<s.left||b.left>s.right)return;
  huds.push([b.left,b.top,b.right,b.bottom,(d.innerText||'').replace(/\\n/g,' ').slice(0,14)]);});
 const hits=[];pips.forEach((p,i)=>{huds.forEach(h=>{const ox=Math.min(p.right,h[2])-Math.max(p.left,h[0]);const oy=Math.min(p.bottom,h[3])-Math.max(p.top,h[1]);
  if(ox>0.5&&oy>0.5)hits.push([i,Math.round(p.left),Math.round(p.top),h[4],+ox.toFixed(1),+oy.toFixed(1)]);});});
 const xs=pips.map(p=>p.left+p.width/2);return {n:pips.length,minx:Math.round(Math.min(...xs)),maxR:+Math.max(...pips.map(p=>p.right)).toFixed(1),
  minL:+Math.min(...pips.map(p=>p.left)).toFixed(1),top:+pips[0].top.toFixed(1),bot:+pips[0].bottom.toFixed(1),svgL:Math.round(s.left),svgR:Math.round(s.right),hits:hits,
  huds:huds.map(h=>[Math.round(h[0]),Math.round(h[1]),Math.round(h[2]),Math.round(h[3]),h[4]])};}"""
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
    await page.wait_for_timeout(2500)
    st = await page.evaluate(STATE_JS)
    print(f"start lv={st['lv']} lives={st['lives']} w={st['w']} h={st['h']} boss={st['boss']}")
    pip_r = 4 if LEVEL == 12 else 3
    g0 = await page.evaluate(GEO_JS, pip_r)
    print("HUD boxes:", g0.get("huds"))
    # Phase A: forced sweep
    sweep_hits = []; sweep_n = set(); extremes = []
    w = st["w"]
    xs = list(range(-20, int(w) + 21, 12))
    for x in xs:
        await page.evaluate(f"()=>{{const b=globalThis.__BBG.bossRef.current;if(b)b.x={x};}}")
        await page.wait_for_timeout(60)
        g = await page.evaluate(GEO_JS, pip_r)
        sweep_n.add(g["n"])
        if g["hits"]: sweep_hits.append((x, g["hits"][:3]))
        if x in (xs[0], xs[-1]) or abs(x - w / 2) < 6: extremes.append((x, g.get("minL"), g.get("maxR"), g.get("top"), g.get("bot")))
    print(f"SWEEP pip_count_set={sweep_n} hit_positions={len(sweep_hits)}/{len(xs)} first={sweep_hits[:4]}")
    print("SWEEP extremes (bossX, rowLeft, rowRight, top, bot):", extremes, "svgL/R:", g0.get("svgL"), g0.get("svgR"))
    await page.evaluate(f"()=>{{const b=globalThis.__BBG.bossRef.current;if(b)b.x={int(w)};}}")
    await page.wait_for_timeout(60)
    await page.screenshot(path="/tmp/pip_right.png", quality=60, clip={"x": 380, "y": 60, "width": 264, "height": 110})
    await page.evaluate("()=>{const b=globalThis.__BBG.bossRef.current;if(b)b.x=0;}")
    await page.wait_for_timeout(60)
    await page.screenshot(path="/tmp/pip_left.png", quality=60, clip={"x": 200, "y": 60, "width": 264, "height": 110})
    # Phase B: natural play
    wall0 = time.time(); prev = st; lives0 = st["lives"]; samples = 0; nat_hits = []; bx = [9999, -1]; hp_trace = []; prev_hp = None; next_t = 0
    fps = []
    fps_js = "()=>new Promise(r=>{let n=0;const t0=performance.now();function f(){n++;if(performance.now()-t0<1000)requestAnimationFrame(f);else r(n)}requestAnimationFrame(f)})"
    fps.append(await page.evaluate(fps_js))
    while time.time() - wall0 < 100:
        st = await page.evaluate(STATE_JS)
        if not st: print("nostate"); break
        if st["over"]:
            print(f"GAME OVER t={prev['t']:.1f}:", (await page.inner_text('[data-testid="bbg-gameover"]'))[:160].replace("\n", " | ")); break
        if st["shop"] or st["lv"] != LEVEL:
            print(f"L{LEVEL} CLEARED t={prev['t']:.1f}s lives_lost={lives0 - prev['lives']}"); break
        if st["boss"]:
            bx = [min(bx[0], round(st["boss"]["x"])), max(bx[1], round(st["boss"]["x"]))]
            if st["boss"]["hp"] != prev_hp: hp_trace.append((round(st["t"], 1), st["boss"]["hp"])); prev_hp = st["boss"]["hp"]
        if int(st["t"] * 3) != int(prev["t"] * 3):
            g = await page.evaluate(GEO_JS, pip_r); samples += 1
            if g.get("hits"): nat_hits.append((round(st["t"], 1), round(st["boss"]["x"]) if st["boss"] else None, g["hits"][:2]))
        if len(fps) < 3 and st["t"] > 10 * len(fps):
            fps.append(await page.evaluate(fps_js))
        prev = st
        if st["t"] < next_t: await page.wait_for_timeout(20); continue
        next_t = st["t"] + 0.3
        cands = [g for g in st["g"] if g[2] != "sneeze-cloud"] or st["g"]
        tx = min(cands, key=lambda g: abs(g[0] - st["w"] / 2))[0] if cands else (st["boss"]["x"] if st["boss"] else None)
        if tx is not None:
            await page.mouse.click(BANK_X0 + BANK_W * max(0, min(st["w"], tx)) / st["w"], BANK_Y)
        await page.mouse.click(*THR_TOP); await page.wait_for_timeout(40)
        await page.mouse.click(*THR_BOT); await page.wait_for_timeout(30)
    print(f"NATURAL samples={samples} boss_x_range={bx} hits={len(nat_hits)} first={nat_hits[:4]}")
    print("hp_trace:", hp_trace[:20])
    print("fps:", fps)
    print("errors:", errs[:5])
except Exception as e:
    print("ERROR", e, "errors:", errs[:5])
    await page.screenshot(path="/tmp/pip_err.png", quality=40, full_page=False)
