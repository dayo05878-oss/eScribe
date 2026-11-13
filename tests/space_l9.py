import re
logs = []
page.on("console", lambda m: logs.append(f"{m.type}: {m.text}"))

async def longpress(tid):
    box = await page.locator(f'[data-testid="{tid}"]').bounding_box()
    await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    await page.mouse.down()
    await page.wait_for_timeout(800)
    await page.mouse.up()

async def hud():
    b = await page.inner_text("body")
    m = re.search(r"LEVEL\s*(\d+)\s*/\s*9", b)
    s = re.search(r"SCORE\s*(\d+)", b)
    l = re.search(r"LIVES\s*(\d+)", b)
    cap = re.search(r"LVL \d+ · [^\n]+", b)
    return (m.group(1) if m else None, s.group(1) if s else None, l.group(1) if l else None, cap.group(0) if cap else None, b)

try:
    await page.set_viewport_size({"width": 844, "height": 390})
    await page.wait_for_timeout(4000)
    await page.click('[data-testid="salihub-play-space"]', force=True)
    await page.wait_for_timeout(7500)
    await longpress("space-debug-next")
    await page.wait_for_timeout(1200)
    if await page.locator('[data-testid="space-coord-lock"]').count():
        await page.click('[data-testid="space-coord-lock"]', force=True)
        print("coord locked")
    else:
        print("NO coord-lock prompt at L2")
    await page.wait_for_timeout(2500)
    lv, sc, li, cap, _ = await hud()
    print("After L2:", lv, sc, li, cap)
    for target in range(3, 10):
        await longpress("space-debug-next")
        await page.wait_for_timeout(2500)
        lv, sc, li, cap, b = await hud()
        sprites = await page.evaluate("() => document.querySelectorAll('[data-testid=\"space-game-surface\"] svg *').length")
        banners = [k for k in ["COORD LOCK", "OXYGEN LEAK", "TWIN HITCHHIKERS", "QUASAR", "GRAVITY PULL", "EVASIVE"] if k in b.upper()]
        print(f"L{target}: hud level={lv} score={sc} lives={li} cap={cap} svgnodes={sprites} banners={banners}")
        if target in (3, 5, 7, 9):
            await page.screenshot(path=f".screenshots/lvl{target}.jpg", quality=40, full_page=False)
        if await page.locator('[data-testid="space-replay"]').count():
            print("GAME OVER early at", target)
            break
    # On L9 wait for gravity ending
    ended = False
    for i in range(30):
        if await page.locator('[data-testid="space-replay"]').count():
            ended = True
            break
        await page.wait_for_timeout(2000)
        if i % 5 == 0:
            lv, sc, li, cap, b = await hud()
            print(f"  L9 wait {i*2}s: level={lv} score={sc} lives={li}")
    b = await page.inner_text("body")
    print("GAME OVER reached:", ended)
    for k in ["Crossed the event horizon", "Navigation lost", "Hull breach", "Oxygen depleted"]:
        if k in b:
            print("  REASON:", k)
    await page.screenshot(path=".screenshots/gameover.jpg", quality=40, full_page=False)
    if ended:
        surf = await page.inner_text('[data-testid="space-game-surface"]')
        print("CARD TEXT:", surf.replace("\n", " | ")[-900:])
except Exception as e:
    print("ERR", e)
    await page.screenshot(path=".screenshots/err.jpg", quality=40, full_page=False)
print("warn/err logs:", [l for l in logs if 'useNativeDriver' in l or l.startswith('error')][:8])
