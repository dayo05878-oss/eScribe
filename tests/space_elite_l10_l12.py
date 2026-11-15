# Space Elite L10-L12 playwright scenario (iteration 50). Paste into browser_automation,
# page_url = <EXPO_BACKEND_URL>/salihub/space/play, viewport 844x390.
# Set MODE: "l12_locked" | "l12_unlocked" | "l11_fast" | "natural_10_12"
import re, time
MODE = "l12_locked"
logs = []
page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))

async def longpress(tid):
    box = await page.locator(f'[data-testid="{tid}"]').bounding_box()
    await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    await page.mouse.down(); await page.wait_for_timeout(650); await page.mouse.up()

async def set_slider(tid, frac_x=None, frac_y=None):
    # mgc-throttle: frac_y 0.01 = max, 0.98 = floor. mgc-bank-right: frac_x 0.95 = +1 (right).
    box = await page.locator(f'[data-testid="{tid}"]').first.bounding_box()
    x = box["x"] + box["width"] * (0.5 if frac_x is None else frac_x)
    y = box["y"] + box["height"] * (0.5 if frac_y is None else frac_y)
    await page.mouse.move(x, y); await page.mouse.down()
    await page.mouse.move(x + 1, y + 1); await page.mouse.move(x, y); await page.mouse.up()

async def body():
    return await page.inner_text("body")

async def dbg_label():
    return (await page.locator('[data-testid="space-debug-next"]').inner_text()).strip()

async def jump_until(label_contains):
    for _ in range(13):
        if label_contains in await dbg_label(): return True
        if await page.locator('[data-testid="space-coord-lock"]').count():
            await page.click('[data-testid="space-coord-lock"]', force=True)
        await longpress("space-debug-next"); await page.wait_for_timeout(150)
        if await page.locator('[data-testid="space-l12-locked"]').count(): return "modal"
    return False

async def shake():
    for i in range(16):
        await set_slider("mgc-bank-right", frac_x=0.05 if i % 2 else 0.95); await page.wait_for_timeout(50)
    await set_slider("mgc-bank-right", frac_x=0.5)

try:
    await page.set_viewport_size({"width": 844, "height": 390})
    await page.wait_for_timeout(5000)
    cta = page.locator('[data-testid="throttle-brief-cta-space"]')
    if await cta.count(): await cta.click(force=True)
    await page.wait_for_timeout(6300)
    await set_slider("mgc-pitch", frac_y=0.5)
    if MODE.startswith("l12"):
        r = await jump_until("NEVER")
        print("modal:", r)
        await page.click(f'[data-testid="space-{MODE.replace("_", "-")}"]', force=True)
    elif MODE == "l11_fast":
        await jump_until("L12")   # must reach L11 < ~14s after liftoff for slingshot (elapsedRef bug)
    else:
        await jump_until("L11")
        await set_slider("mgc-bank-right", frac_x=0.82)
    await set_slider("mgc-throttle", frac_y=0.98)
    L0 = time.time(); last = None; shook = 0; burned = False
    while time.time() - L0 < 85:
        b = await body()
        m = re.search(r"LVL (\d+)", b)
        lives = re.search(r"LIVES\s*(\d+)", b)
        keys = tuple(k for k in ["CANOPY BLIND", "SIGNAL RETURNING", "EVASIVE MANEUVERS", "CLUSTER AWAKE",
                                 "SLINGSHOT · BURN", "CLEAN BURN", "HUD · LOCKED", "HUD · DEGRADED"] if k in b)
        st = (m.group(1) if m else None, lives.group(1) if lives else None, keys)
        if st != last:
            print(f"+{time.time()-L0:4.1f}s", st); last = st
        if "SLINGSHOT · BURN" in b and not burned:
            await set_slider("mgc-throttle", frac_y=0.01); burned = True
        if "CLEAN BURN" in b:
            await set_slider("mgc-throttle", frac_y=0.98)
        if ("CANOPY BLIND" in keys or "EVASIVE MANEUVERS" in keys) and shook < 4:
            await shake(); shook += 1
        if await page.locator('[data-testid="space-replay"]').count():
            i = b.find("MISSION REPLAY"); print("RECAP:", b[i:i + 520].replace("\n", " | ")); break
        await page.wait_for_timeout(300)
    await page.screenshot(path=".screenshots/space_elite_end.jpg", quality=40, full_page=False)
except Exception as e:
    print("ERR", e)
print("errors:", logs[:5])
