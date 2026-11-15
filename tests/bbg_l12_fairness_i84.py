# Baby Basha Germ L12 Lord Influenza fairness retest (iteration 84) - paste body into browser_automation.
# MODE: "slow" (~2.5 bashes/s, aim noise 25px) or "fast" (~4 bashes/s, perfect aim). RUNS: number of runs.
import random, time
MODE = "__MODE__"
RUNS = __RUNS__
BANK_X0, BANK_W, BANK_Y = 654, 180, 361
THR_TOP, THR_BOT = (717, 154), (717, 331)
URL = "__URL__"

async def setup(page, jumps):
    await page.goto(URL)
    await page.wait_for_selector('[data-testid="throttle-brief-cta-bonus"]', timeout=30000)
    await page.click('[data-testid="throttle-brief-cta-bonus"]', force=True)
    await page.wait_for_timeout(1500)
    for i in range(jumps):
        await page.hover('[data-testid="bbg-debug-next"]')
        await page.mouse.down(); await page.wait_for_timeout(700); await page.mouse.up()
        await page.wait_for_timeout(500)

STATE_JS = """()=>{const B=globalThis.__BBG;if(!B)return null;return {w:B.box.w,h:B.box.h,
 g:B.germsRef.current.map(g=>[g.x,g.y,g.kind,g.vx,g.age]),lv:B.levelRef.current,lives:B.livesRef.current,
 t:B.levelElapsedRef.current,rush:B.rushChargeRef.current,ra:B.rushActiveRef.current,
 boss:B.bossRef.current?{x:B.bossRef.current.x,hp:B.bossRef.current.hp}:null}}"""

async def run_once(page, idx):
    await setup(page, 11)
    st = await page.evaluate(STATE_JS)
    print(f"[run{idx}] start lv={st and st['lv']} lives={st and st['lives']} boss={st and st['boss']}")
    if not st or st["lv"] != 12:
        print(f"[run{idx}] FAIL could not reach L12"); return None
    lives0 = st["lives"]; prev_lives = lives0; prev_hp = st["boss"]["hp"] if st["boss"] else None
    prev_ra = False; bashes = 0; t0 = st["t"]; wall0 = time.time()
    losses = []; shatters = []; rushes = []; result = "timeout"
    next_t = 0; INTERVAL = 0.4 if MODE == "slow" else 0.25
    while time.time() - wall0 < 200:
        st = await page.evaluate(STATE_JS)
        if not st: result = "nostate"; break
        if st["lv"] != 12: result = "WIN (advanced to L%d)" % st["lv"]; break
        if st["lives"] < prev_lives:
            bx, by = st["w"] / 2, st["h"] * 0.82
            near = sorted(st["g"], key=lambda g: (g[0]-bx)**2 + (g[1]-by)**2)[:2]
            losses.append((round(st["t"], 2), st["boss"]["x"] - bx if st["boss"] else None,
                           [(round(g[0]-bx), round(g[1]-by), g[2], round(g[3]), round(g[4], 2)) for g in near]))
            prev_lives = st["lives"]
        if st["lives"] <= 0: result = "LOSS"; break
        if st["ra"] and not prev_ra: rushes.append(round(st["t"], 1))
        prev_ra = st["ra"]
        if st["boss"] and prev_hp is not None and st["boss"]["hp"] < prev_hp:
            shatters.append((round(st["t"], 1), prev_hp, st["boss"]["hp"])); prev_hp = st["boss"]["hp"]
        if prev_hp == 0 or (st["boss"] and st["boss"]["hp"] <= 0):
            await page.wait_for_timeout(3500)
            body = await page.inner_text("body")
            result = "WIN" if "whole house" in body else "HP0 but no debrief: " + body[:120].replace("\n", " ")
            break
        if st["t"] < next_t:
            await page.wait_for_timeout(20); continue
        next_t = st["t"] + INTERVAL
        w = st["w"]; tx = None
        if st["g"]:
            tx = min(st["g"], key=lambda g: abs(g[0] - w / 2))[0]
            if MODE == "slow": tx += random.gauss(0, 25)
        elif st["boss"]:
            tx = st["boss"]["x"]
        if tx is not None:
            tx = max(0, min(w, tx))
            await page.mouse.click(BANK_X0 + BANK_W * tx / w, BANK_Y)
        await page.mouse.click(*THR_TOP); await page.wait_for_timeout(40)
        await page.mouse.click(*THR_BOT); await page.wait_for_timeout(30)
        bashes += 1
    st2 = await page.evaluate(STATE_JS)
    dur = (st["t"] - t0) if st else 0
    wall = time.time() - wall0
    l30 = len([l for l in losses if l[0] <= 30])
    print(f"[run{idx}] RESULT={result} gameT={dur:.1f}s bash_rate_game={bashes/max(dur,1):.2f}/s wall={wall:.0f}s lives_lost={len(losses)} lost_in_first30s={l30}")
    print(f"[run{idx}] rushes={rushes} shatters={shatters}")
    for l in losses: print(f"[run{idx}]   LIFE LOST t={l[0]} bossDx={l[1]} nearest={l[2]}")
    return result, len(losses), l30

errs = []
page.on("pageerror", lambda e: errs.append(str(e)))
try:
    await page.set_viewport_size({"width": 844, "height": 390})
    out = []
    for i in range(RUNS):
        out.append(await run_once(page, i))
    print("SUMMARY", MODE, out, "pageerrors:", errs[:3])
except Exception as e:
    print("ERROR", e)
    await page.screenshot(path="/tmp/bbg_err.png", quality=40, full_page=False)
