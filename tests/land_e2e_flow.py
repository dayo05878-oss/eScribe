# Land (SALIHUB) E2E regression script — paste body into browser_automation (page provided).
# Landscape 844x390 is required: in portrait 390x844 the MGC play surface collapses to ~2px wide.
# Flow: /salihub/land -> salihub-play-land -> L1 prep (8s) -> L2 lights (3.5s) -> L3 ->
#       throttle full then zero -> floor warning -> view toggle -> wait game-over -> REPLAY -> high score.
await page.set_viewport_size({"width": 844, "height": 390})

async def hud():
    return await page.evaluate("""() => { const t=document.body.innerText;
      const m=t.match(/LEVEL\\s*(\\d+)/); const s=t.match(/SCORE\\s*(\\d+)/); const lv=t.match(/LIVES\\s*(\\d+)/);
      return `L=${m&&m[1]} S=${s&&s[1]} lives=${lv&&lv[1]}`; }""")

try:
    await page.goto("http://localhost:3000/salihub/land", wait_until="networkidle")
    await page.wait_for_timeout(2000)
    await page.click('[data-testid="salihub-play-land"]', force=True)
    await page.wait_for_timeout(1000)
    assert "/salihub/land/play" in page.url, f"play route bounced: {page.url}"
    for i in range(24):  # watch L1 -> L2 -> lights -> L3
        await page.wait_for_timeout(500)
        lights = await page.evaluate("""() => Array.from(document.querySelectorAll('circle[r="9"]')).map(c=>c.getAttribute('fill')).join(',')""")
        print(f"t+{(i+1)*0.5+1:.1f}s", await hud(), lights, await page.locator('[data-testid="land-brief-banner"]').all_inner_texts())
    thr = await page.locator('[data-testid="mgc-throttle"]').bounding_box()
    await page.mouse.click(thr['x'] + 5, thr['y'] + 3)                    # full throttle
    await page.wait_for_timeout(600)
    await page.mouse.click(thr['x'] + 5, thr['y'] + thr['height'] - 2)    # zero throttle
    seen = []
    for _ in range(12):
        await page.wait_for_timeout(80)
        seen += await page.locator('[data-testid="land-hud-warning"], [data-testid="land-warn-banner"]').all_inner_texts()
    print("FLOOR WARNING:", "THROTTLE FLOOR · STUCK AT LEVEL MINIMUM" in seen)
    await page.click('[data-testid="land-view-toggle"]', force=True)
    await page.wait_for_timeout(500)
    print("toggle ->", await page.locator('[data-testid="land-view-toggle"]').inner_text())
    await page.click('[data-testid="land-view-toggle"]', force=True)
    for i in range(180):  # zero-throttle runs can last ~2 min of race time
        await page.wait_for_timeout(1000)
        if await page.locator('[data-testid="land-gameover-card"]').count():
            print("GAME OVER", await hud()); break
    print((await page.locator('[data-testid="land-gameover-card"]').inner_text())[:500])
    await page.click('[data-testid="land-gameover-replay"]', force=True)
    await page.wait_for_timeout(800)
    print("after replay", await hud())
    await page.goto("http://localhost:3000/salihub/land", wait_until="networkidle")
    await page.wait_for_timeout(2000)
    txt = await page.evaluate("() => document.body.innerText")
    print("HIGH SCORES:", txt[txt.find("HIGH SCORES"):][:200])
except Exception as e:
    print("ERR", e)
