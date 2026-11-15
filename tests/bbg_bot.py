# Baby Basha Germ playwright bot helpers (L10-L12 retest). Paste into browser_automation scripts.
# Requires the temporary __BBG global instrumentation in bonus-canvas.tsx runTick.
BANK_X0, BANK_W, BANK_Y = 654, 180, 361
THR_TOP, THR_BOT = (717, 154), (717, 331)

async def bot_step(page, prefer=None):
    st = await page.evaluate("""()=>{const B=globalThis.__BBG;return {w:B.box.w,h:B.box.h,
      g:B.germsRef.current.map(g=>[g.x,g.y,g.kind,g.vx]),lv:B.levelRef.current,lives:B.livesRef.current,
      cleared:B.germsThisLevelRef.current,t:B.levelElapsedRef.current,rush:B.rushChargeRef.current,
      ra:B.rushActiveRef.current,boss:B.bossRef.current?{x:B.bossRef.current.x,hp:B.bossRef.current.hp,ph:B.bossRef.current.phase,sh:B.bossRef.current.shieldHp}:null}}""")
    w = st["w"]
    tx = None
    if st["boss"] and prefer == "boss":
        tx = st["boss"]["x"]
    elif st["g"]:
        cand = st["g"]
        if prefer:
            c2 = [g for g in cand if g[2] == prefer]
            cand = c2 or cand
        # target the germ most threatening the baby (closest to center, heading inward)
        tx = min(cand, key=lambda g: abs(g[0] - w / 2))[0] + 0
        tx = max(0, min(w, tx))
    elif st["boss"]:
        tx = st["boss"]["x"]
    if tx is not None:
        await page.mouse.click(BANK_X0 + BANK_W * tx / w, BANK_Y)
    await page.mouse.click(*THR_TOP)
    await page.wait_for_timeout(40)
    await page.mouse.click(*THR_BOT)
    await page.wait_for_timeout(30)
    return st
