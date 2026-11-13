# Underwater (Game 6) L9 burn-gate harness (iteration 48). Paste body into browser_automation (page provided).
# Viewport 844x390. Patches hitPlayer in-browser (NO repo change). Full throttle, no beacon, tap BURN every ~0.55s.
# Checks uw-replay FIRST each loop (the torch button stays visible under the debrief overlay).
# Expected (correct behaviour): victory only when TORCH-ARM shows 0 CELLS (24 taps). iter48 observed: victory after 12 taps / 4 cells left.
import re, time
BASE = "https://mee-preview.preview.emergentagent.com"  # = EXPO_PACKAGER_PROXY_URL
PATCH = ("if (ts() < invulnUntilRef.current) return;\n      livesRef.current -= 1;\n"
         "      integrityRef.current = Math.max(0, integrityRef.current - 0.22);")


async def _patch(route):
    r = await route.fetch()
    await route.fulfill(response=r, body=(await r.text()).replace(PATCH, "return;"))


async def set_throttle(page, top=True):
    bb = await page.locator('[data-testid="mgc-throttle"]').bounding_box()
    x = bb['x'] + bb['width'] / 2
    y0 = bb['y'] + bb['height'] - 3 if top else bb['y'] + 3
    y1 = bb['y'] + 3 if top else bb['y'] + bb['height'] - 3
    await page.mouse.move(x, y0); await page.mouse.down()
    for i in range(24):
        await page.mouse.move(x, y0 + (y1 - y0) * (i + 1) / 24); await page.wait_for_timeout(30)
    await page.mouse.up()


async def torch_state(page):
    # returns {"cells": "8", "bars": ["35%", "17%"]}  (burn bar, net-pull bar)
    return await page.evaluate("""() => {const w=document.querySelector('[data-testid="uw-torch-wrap"]'); if(!w) return null;
      return {cells:(w.innerText.match(/(\\d+) CELLS/)||[])[1],
              bars:[...w.querySelectorAll('div')].map(d=>d.style.width).filter(x=>x&&x.endsWith('%'))};}""")


async def run(page):
    await page.route("**/entry.bundle*", _patch)
    await page.set_viewport_size({"width": 844, "height": 390})
    await page.goto(BASE + "/salihub/underwater")
    await page.click('[data-testid="salihub-play-underwater"]', force=True)
    await page.wait_for_selector('[data-testid="mgc-throttle"]')
    await set_throttle(page, True)
    t0, t9, taps = time.time(), None, 0
    while time.time() - t0 < 260:
        if await page.is_visible('[data-testid="uw-replay"]'):
            print("END taps=%d state=%s" % (taps, await torch_state(page)))
            return
        body = await page.inner_text("body")
        if (re.findall(r'LEVEL\s+(\d)', body) or [None])[0] == '9' and t9 is None:
            t9 = time.time(); await page.wait_for_timeout(5000)
        if t9 and await page.is_visible('[data-testid="uw-torch-btn"]'):
            await page.click('[data-testid="uw-torch-btn"]', force=True); taps += 1
            print(taps, await torch_state(page)); await page.wait_for_timeout(500); continue
        await page.wait_for_timeout(2000)

# await run(page)
