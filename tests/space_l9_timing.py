import re, time
# L9 Event Horizon timing + ship-position trace (follow-up to iter 34)
logs = []
page.on("console", lambda m: logs.append(f"{m.type}: {m.text}"))

async def longpress(tid):
    box = await page.locator(f'[data-testid="{tid}"]').bounding_box()
    await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    await page.mouse.down()
    await page.wait_for_timeout(800)
    await page.mouse.up()

SHIP_JS = """() => {
  const s = document.querySelector('[data-testid="space-game-surface"] svg');
  if (!s) return null;
  const r = s.getBoundingClientRect();
  const c = Array.from(s.querySelectorAll('circle')).find(e => (e.getAttribute('stroke')||'').toUpperCase()==='#67E8F9');
  if (!c) return {w:r.width,h:r.height,x:null,y:null};
  return {w:r.width,h:r.height,x:parseFloat(c.getAttribute('cx')),y:parseFloat(c.getAttribute('cy'))};
}"""

try:
    await page.set_viewport_size({"width": 844, "height": 390})
    await page.wait_for_timeout(4000)
    await page.click('[data-testid="salihub-play-space"]', force=True)
    await page.wait_for_timeout(7500)
    await longpress("space-debug-next")
    await page.wait_for_timeout(1200)
    if await page.locator('[data-testid="space-coord-lock"]').count():
        await page.click('[data-testid="space-coord-lock"]', force=True)
    await page.wait_for_timeout(1500)
    for target in range(3, 10):
        await longpress("space-debug-next")
        await page.wait_for_timeout(1200 if target < 9 else 0)
        if await page.locator('[data-testid="space-replay"]').count():
            print("GAME OVER early at", target); break
    t0 = time.time()
    b = await page.inner_text("body")
    m = re.search(r"LEVEL\s*(\d+)\s*/\s*9", b)
    print("Entered level:", m.group(1) if m else None, "banners GRAVITY PULL:", "GRAVITY PULL" in b.upper())
    ended = False
    while time.time() - t0 < 60:
        if await page.locator('[data-testid="space-replay"]').count():
            ended = True; break
        p = await page.evaluate(SHIP_JS)
        if p and p.get("x") is not None:
            nx, ny = p["x"]/p["w"], p["y"]/p["h"]
            d = ((0.72-nx)**2 + (0.5-ny)**2) ** 0.5
            print(f"  t={time.time()-t0:5.1f}s ship=({nx:.3f},{ny:.3f}) distBH={d:.3f}")
        else:
            print(f"  t={time.time()-t0:5.1f}s ship=? {p}")
        await page.wait_for_timeout(500)
    el = time.time() - t0
    print(f"GAME OVER reached: {ended} after {el:.1f}s")
    await page.screenshot(path=".screenshots/l9_end.jpg", quality=40, full_page=False)
    b = await page.inner_text("body")
    print("Reason event horizon:", "Crossed the event horizon" in b)
    print("GRAVITY PULL banner visible:", "GRAVITY PULL" in b.upper())
    for line in b.split("\n"):
        if any(k in line.upper() for k in ["GRAVITY", "EVENT HORIZON", "PTS", "HORIZON"]):
            print("  LINE:", line)
except Exception as e:
    print("ERR", e)
    await page.screenshot(path=".screenshots/l9_err.jpg", quality=40, full_page=False)
print("err logs:", [l for l in logs if l.startswith('error')][:5])
