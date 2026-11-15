# Baby Basha Germ generic bot (iteration 85) - paste body into browser_automation after replacing __MODE__/__START__/__END__/__URL__.
# Needs temporary instrumentation line after `const s = stateRef.current;` in runTick:
#   (globalThis as any).__BBG = { box, germsRef, levelRef, livesRef, levelElapsedRef, rushChargeRef, rushActiveRef, bossRef };
# MODE: "aim" (targets nearest germ incl. homers), "ignore" (L12: never aims at homing clouds), "passive" (no bashing, crosshair far left)
import random, time
MODE = "__MODE__"
START = __START__
END = __END__
TARGETS = __TARGETS__
MAXWALL = __MAXWALL__
BANK_X0, BANK_W, BANK_Y = 654, 180, 361
THR_TOP, THR_BOT = (717, 154), (717, 331)
URL = "__URL__"

STATE_JS = """()=>{const B=globalThis.__BBG;if(!B)return null;return {w:B.box.w,h:B.box.h,
 g:B.germsRef.current.map(g=>[g.x,g.y,g.kind,g.vx,g.age,g.id]),lv:B.levelRef.current,lives:B.livesRef.current,
 t:B.levelElapsedRef.current,rush:B.rushChargeRef.current,ra:B.rushActiveRef.current,
 shop:!!document.querySelector('[data-testid=\"bbg-shop\"]'),over:!!document.querySelector('[data-testid=\"bbg-gameover\"]'),
 boss:B.bossRef.current?{x:B.bossRef.current.x,hp:B.bossRef.current.hp,ph:B.bossRef.current.phase}:null}}"""

errs = []
page.on("pageerror", lambda e: errs.append(str(e)))
page.on("console", lambda m: errs.append("console.error: " + m.text) if m.type == "error" else None)
try:
    await page.set_viewport_size({"width": 844, "height": 390})
    await page.goto(URL)
    await page.wait_for_selector('[data-testid="throttle-brief-cta-bonus"]', timeout=30000)
    await page.click('[data-testid="throttle-brief-cta-bonus"]', force=True)
    await page.wait_for_timeout(1500)
    for i in range(START - 1):
        await page.hover('[data-testid="bbg-debug-next"]')
        await page.mouse.down(); await page.wait_for_timeout(700); await page.mouse.up()
        await page.wait_for_timeout(500)
    st = await page.evaluate(STATE_JS)
    print(f"start lv={st and st['lv']} lives={st and st['lives']} w={st and st['w']} h={st and st['h']}")
    wall0 = time.time(); cur = st["lv"]; lv_lives0 = st["lives"]; prev_lives = st["lives"]
    prev_hp = st["boss"]["hp"] if st["boss"] else None; hp_trace = [prev_hp] if prev_hp is not None else []
    heals = 0; homers = {}; losses = []; rushes = []; prev_ra = False; next_t = 0; last_t = 0
    hp_min_x = None; hp_max_x = None; shop_seen = 0
    INTERVAL = 0.3
    while time.time() - wall0 < MAXWALL:
        st = await page.evaluate(STATE_JS)
        if not st: print("nostate"); break
        if st["over"]:
            print(f"GAME OVER on L{cur} t={last_t:.1f} body:", (await page.inner_text('[data-testid="bbg-gameover"]'))[:200].replace("\n", " | "))
            break
        if st["shop"]:
            shop_seen += 1
            print(f"  shop shown after L{cur}")
            await page.wait_for_timeout(800)
            await page.click('[data-testid="bbg-shop-continue"]', force=True)
            await page.wait_for_timeout(1200)
            continue
        if st["lv"] != cur or st["t"] < last_t - 1:
            print(f"L{cur} CLEARED t={last_t:.1f}s lives_lost={lv_lives0 - prev_lives} hp_trace={hp_trace[:40]} heals={heals} bossX=[{hp_min_x},{hp_max_x}] homers={sorted(homers.values())} rushes={rushes} losses={losses}")
            cur = st["lv"]; lv_lives0 = st["lives"]; prev_lives = st["lives"]; prev_hp = st["boss"]["hp"] if st["boss"] else None
            hp_trace = [prev_hp] if prev_hp is not None else []; heals = 0; homers = {}; losses = []; rushes = []; hp_min_x = hp_max_x = None
            next_t = 0
            if cur > END: break
        if st["lv"] not in TARGETS and st["lv"] <= END:
            await page.hover('[data-testid="bbg-debug-next"]')
            await page.mouse.down(); await page.wait_for_timeout(700); await page.mouse.up()
            await page.wait_for_timeout(500); continue
        last_t = st["t"]
        w = st["w"]; h = st["h"]
        for g in st["g"]:
            if g[2] == "sneeze-cloud" and abs(g[3]) < 0.14 * w and g[5] not in homers:
                homers[g[5]] = round(st["t"] - g[4], 1)
        if st["lives"] < prev_lives:
            bx, by = w / 2, h * 0.82
            near = sorted(st["g"], key=lambda g: (g[0]-bx)**2 + (g[1]-by)**2)[:1]
            losses.append((round(st["t"], 1), [("HOMER" if abs(g[3]) < 0.14 * w else g[2], round(g[0]-bx), round(g[1]-by), g[5]) for g in near]))
            prev_lives = st["lives"]
        if st["ra"] and not prev_ra: rushes.append(round(st["t"], 1))
        prev_ra = st["ra"]
        if st["boss"]:
            bxp = st["boss"]["x"]; hp_min_x = round(bxp) if hp_min_x is None else min(hp_min_x, round(bxp)); hp_max_x = round(bxp) if hp_max_x is None else max(hp_max_x, round(bxp))
            hp = st["boss"]["hp"]
            if prev_hp is not None and hp != prev_hp:
                if hp > prev_hp: heals += 1
                hp_trace.append((round(st["t"], 1), hp)); prev_hp = hp
            elif prev_hp is None: prev_hp = hp
        if MODE == "passive":
            if st["t"] > 0 and next_t == 0:
                await page.mouse.click(BANK_X0 + 2, BANK_Y); next_t = 1
            await page.wait_for_timeout(100); continue
        if st["t"] < next_t:
            await page.wait_for_timeout(20); continue
        next_t = st["t"] + INTERVAL
        cands = st["g"]
        if MODE == "ignore":
            cands = [g for g in cands if not (g[2] == "sneeze-cloud" and abs(g[3]) < 0.14 * w)]
        tx = None
        if cands:
            # prefer crumbs on L6 (heal loop), else nearest to baby
            tx = min(cands, key=lambda g: abs(g[0] - w / 2))[0] + random.gauss(0, 15)
        elif st["boss"]:
            tx = st["boss"]["x"]
        if tx is not None:
            tx = max(0, min(w, tx))
            await page.mouse.click(BANK_X0 + BANK_W * tx / w, BANK_Y)
        await page.mouse.click(*THR_TOP); await page.wait_for_timeout(40)
        await page.mouse.click(*THR_BOT); await page.wait_for_timeout(30)
    else:
        print(f"WALL TIMEOUT on L{cur} t={last_t:.1f} lives={prev_lives} hp_trace={hp_trace[:40]} heals={heals} homers={sorted(homers.values())} rushes={rushes} losses={losses}")
    body = await page.inner_text("body")
    if "whole house" in body: print("DEBRIEF: 'whole house' text present")
    await page.screenshot(path="/tmp/bbg_end.png", quality=40, full_page=False)
    print("shop_seen", shop_seen, "errors:", errs[:5])
except Exception as e:
    print("ERROR", e, "errors:", errs[:5])
    await page.screenshot(path="/tmp/bbg_err.png", quality=40, full_page=False)
