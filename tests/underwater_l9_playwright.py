# Underwater (Game 6) L9 path harness — paste body into browser_automation tool (page object provided).
# Viewport 844x390. Patches the dev bundle at request time (NO repo change) to make hitPlayer a no-op so
# the sub survives to L9 deterministically. Modes: "no_burn_full" (hold 100% throttle, never BURN),
# "no_burn_idle" (drop throttle to min on L9, never BURN), "beacon_burn" (lock L2 beacon + tap BURN ~2/s).
import re, time
MODE = "beacon_burn"
BASE = "https://mee-preview.preview.emergentagent.com"  # = EXPO_PACKAGER_PROXY_URL
PATCH = ("if (ts() < invulnUntilRef.current) return;\n      livesRef.current -= 1;\n"
         "      integrityRef.current = Math.max(0, integrityRef.current - 0.22);")


async def _patch(route):
    r = await route.fetch()
    body = await r.text()
    await route.fulfill(response=r, body=body.replace(PATCH, "return;"))


async def set_throttle(page, top=True):
    bb = await page.locator('[data-testid="mgc-throttle"]').bounding_box()
    x = bb['x'] + bb['width'] / 2
    y0 = bb['y'] + bb['height'] - 3 if top else bb['y'] + 3
    y1 = bb['y'] + 3 if top else bb['y'] + bb['height'] - 3
    await page.mouse.move(x, y0)
    await page.mouse.down()
    for i in range(24):
        await page.mouse.move(x, y0 + (y1 - y0) * (i + 1) / 24)
        await page.wait_for_timeout(30)
    await page.mouse.up()


async def run(page):
    await page.route("**/entry.bundle*", _patch)
    await page.set_viewport_size({"width": 844, "height": 390})
    await page.goto(BASE + "/salihub/underwater")
    await page.click('[data-testid="salihub-play-underwater"]', force=True)
    await page.wait_for_selector('[data-testid="mgc-throttle"]')
    await set_throttle(page, True)
    if MODE == "beacon_burn":
        await page.click('[data-testid="uw-beacon-lock"]', force=True, timeout=20000)
    t0, t9 = time.time(), None
    while time.time() - t0 < 285:
        body = await page.inner_text("body")
        lvl = (re.findall(r'LEVEL\s+(\d)', body) or [None])[0]
        if lvl == '9' and t9 is None:
            t9 = time.time()
            if MODE == "no_burn_idle":
                await set_throttle(page, False)
        if t9 and MODE == "beacon_burn" and await page.is_visible('[data-testid="uw-torch-btn"]'):
            await page.click('[data-testid="uw-torch-btn"]', force=True)
            await page.wait_for_timeout(450)
            continue
        if await page.is_visible('[data-testid="uw-replay"]'):
            print("GAME OVER L9 t+%.1f" % (time.time() - t9 if t9 else -1), body[150:500])
            return
        await page.wait_for_timeout(400)

# await run(page)
