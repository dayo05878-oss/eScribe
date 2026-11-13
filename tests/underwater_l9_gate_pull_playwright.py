# Underwater (Game 6) iteration 49: L9 victory gate + pull slowdown + full burn + L1/L2 regression.
# Paste body into browser_automation (page provided). Set MODE: "none" (0 taps), "partial" (12 taps = 4 cells), "full" (24 taps).
# Patches hitPlayer in-browser (NO repo change). Full throttle, no beacon.
import re, time
BASE = "https://mee-preview.preview.emergentagent.com"  # = EXPO_PACKAGER_PROXY_URL
MODE = "none"
TAPS = {"none": 0, "partial": 12, "full": 24}[MODE]
PATCH = re.compile(r"if \(ts\(\) < invulnUntilRef\.current\) return;\s*livesRef\.current -= 1;\s*"
                   r"integrityRef\.current = Math\.max\(0, integrityRef\.current - 0\.22\);")


async def _patch(route):
    r = await route.fetch()
    txt = await r.text()
    new, k = PATCH.subn("return;", txt)
    print("PATCH_COUNT", k)
    await route.fulfill(response=r, body=new)


async def set_throttle(page):
    bb = await page.locator('[data-testid="mgc-throttle"]').bounding_box()
    x = bb['x'] + bb['width'] / 2
    y0, y1 = bb['y'] + bb['height'] - 3, bb['y'] + 3
    await page.mouse.move(x, y0); await page.mouse.down()
    for i in range(24):
        await page.mouse.move(x, y0 + (y1 - y0) * (i + 1) / 24); await page.wait_for_timeout(30)
    await page.mouse.up()


async def torch_state(page):
    return await page.evaluate("""() => {const w=document.querySelector('[data-testid="uw-torch-wrap"]'); if(!w) return null;
      return {cells:(w.innerText.match(/(\\d+) CELLS/)||[])[1],
              bars:[...w.querySelectorAll('div')].map(d=>d.style.width).filter(x=>x&&x.endsWith('%'))};}""")


async def run(page):
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.route("**/entry.bundle*", _patch)
    await page.set_viewport_size({"width": 844, "height": 390})
    await page.goto(BASE + "/salihub/underwater")
    await page.click('[data-testid="salihub-play-underwater"]', force=True)
    await page.wait_for_selector('[data-testid="mgc-throttle"]')
    t0 = time.time(); await set_throttle(page)
    lvl, t9, taps, bstart, bend, last_log = None, None, 0, None, None, 0
    while time.time() - t0 < 270:
        el = time.time() - t0
        if await page.is_visible('[data-testid="uw-replay"]'):
            body = await page.inner_text("body")
            print("END mode=%s taps=%d el=%.1f L9dt=%s state=%s" % (MODE, taps, el,
                  ("%.1f" % (time.time() - t9)) if t9 else None, await torch_state(page)))
            print("DEBRIEF:", re.sub(r"\s+", " ", body)[:600])
            await page.screenshot(path=".screenshots/uw_%s_end.png" % MODE, quality=40, full_page=False)
            break
        body = await page.inner_text("body")
        m = re.findall(r'LEVEL\s+(\d)', body); cur = m[0] if m else None
        if cur != lvl:
            print("t=%.1f LEVEL %s -> %s" % (el, lvl, cur)); lvl = cur
            if cur == '9': t9 = time.time()
        bp = await page.is_visible('[data-testid="uw-beacon-prompt"]')
        if bp and bstart is None: bstart = el; print("t=%.1f beacon prompt shown" % el)
        if bstart is not None and bend is None and not bp: bend = el; print("t=%.1f beacon prompt gone (%.1fs)" % (el, bend - bstart))
        if t9 and taps < TAPS and await page.is_visible('[data-testid="uw-torch-btn"]'):
            await page.click('[data-testid="uw-torch-btn"]', force=True); taps += 1
            print("tap", taps, "L9dt=%.1f" % (time.time() - t9), await torch_state(page)); await page.wait_for_timeout(350); continue
        if t9 and time.time() - last_log > 3:
            last_log = time.time(); beats = re.findall(r'(\d+)\s*/\s*21', body)
            print("L9dt=%.1f state=%s beats=%s" % (time.time() - t9, await torch_state(page), beats[:1]))
        await page.wait_for_timeout(250 if not t9 else 400)
    print("PAGE_ERRORS", errs)

await run(page)
