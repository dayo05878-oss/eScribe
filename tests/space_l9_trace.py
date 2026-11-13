# L9 Event Horizon re-verify with ship-position trace. Set MODE = "passive" or "full" at top via string replace.
import re, time
MODE = "passive"
logs = []
page.on("console", lambda m: logs.append(f"{m.type}: {m.text}"))

async def longpress(tid):
    box = await page.locator(f'[data-testid="{tid}"]').bounding_box()
    await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    await page.mouse.down()
    await page.wait_for_timeout(800)
    await page.mouse.up()

async def ship():
    return await page.evaluate("""() => {
      const surf = document.querySelector('[data-testid="space-game-surface"]');
      if (!surf) return null;
      const c = surf.querySelector('circle[stroke="#67E8F9"]');
      if (!c) return null;
      const r = c.ownerSVGElement.getBoundingClientRect();
      const cx = parseFloat(c.getAttribute('cx')), cy = parseFloat(c.getAttribute('cy'));
      const nx = cx / r.width, ny = cy / r.height;
      return [nx.toFixed(3), ny.toFixed(3), Math.hypot(0.72-nx, 0.5-ny).toFixed(3)];
    }""")

async def hud():
    b = await page.inner_text("body")
    m = re.search(r"LEVEL\s*(\d+)\s*/\s*9", b)
    l = re.search(r"LIVES\s*(\d+)", b)
    return (m.group(1) if m else None, l.group(1) if l else None, b)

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
    await page.wait_for_timeout(1500)
    for target in range(3, 10):
        await longpress("space-debug-next")
        await page.wait_for_timeout(900 if target < 9 else 0)
    lv, li, _ = await hud()
    print("At level", lv, "lives", li, "MODE", MODE)
    if MODE == "full":
        box = await page.locator('[data-testid="mgc-throttle"]').bounding_box()
        print("throttle box", box)
        await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + 2)
        await page.mouse.down()
    t0 = time.time()
    ended = False
    while time.time() - t0 < 45:
        if await page.locator('[data-testid="space-replay"]').count():
            ended = True
            break
        s = await ship()
        lv, li, _ = await hud()
        print(f"t={time.time()-t0:5.1f}s ship={s} level={lv} lives={li}")
        await page.wait_for_timeout(1000)
    if MODE == "full":
        await page.mouse.up()
    print("ENDED:", ended, "after", round(time.time() - t0, 1), "s")
    b = await page.inner_text("body")
    for k in ["Crossed the event horizon", "Navigation lost", "Hull breach", "Oxygen depleted"]:
        if k in b:
            print("  REASON:", k)
    await page.screenshot(path=f".screenshots/l9_{MODE}.jpg", quality=40, full_page=False)
    if ended:
        surf = await page.inner_text('[data-testid="space-game-surface"]')
        print("CARD TEXT:", surf.replace("\n", " | ")[-700:])
except Exception as e:
    print("ERR", e)
    await page.screenshot(path=".screenshots/err.jpg", quality=40, full_page=False)
print("err logs:", [l for l in logs if l.startswith('error')][:6])
