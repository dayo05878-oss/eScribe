# Air L11 "Swarm's Own Song" + L12 "Locked Coordinates" playwright harness (iteration 54).
# Paste into browser_automation, page_url = <EXPO_PUBLIC_BACKEND_URL>/salihub/air/play, viewport 844x390.
# MODE: "modal_locked" | "modal_search"  -> jump to L11 (coord YES), sample L11, DBG -> modal, pick branch, run L12 to touchdown
#       "natural_yes" | "natural_no"     -> L2 prompt YES/NO, DBG to L11, then let L11 run out naturally -> L12 must NOT show modal
#       "replay_after_modal"             -> modal_search to touchdown, REPLAY, natural_yes -> L12 must be LOCKED (stale override check)
import re, time
MODE = "modal_locked"
GO_RE = re.compile(r"(Touchdown[^\n]*|Debrief[^\n]*)")
logs = []
page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))

async def longpress(tid):
    box = await page.locator(f'[data-testid="{tid}"]').bounding_box()
    await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    await page.mouse.down(); await page.wait_for_timeout(650); await page.mouse.up()

async def set_slider(tid, frac_x=None, frac_y=None):
    box = await page.locator(f'[data-testid="{tid}"]').first.bounding_box()
    x = box["x"] + box["width"] * (0.5 if frac_x is None else frac_x)
    y = box["y"] + box["height"] * (0.5 if frac_y is None else frac_y)
    await page.mouse.move(x, y); await page.mouse.down()
    await page.mouse.move(x + 1, y + 1); await page.mouse.move(x, y); await page.mouse.up()

async def body():
    return await page.inner_text("body")

async def lvl():
    m = re.search(r"LEVEL\s*(\d+)\s*/\s*12", await body())
    return int(m.group(1)) if m else None

async def cnt(tid):
    return await page.locator(f'[data-testid="{tid}"]').count()

PROBE = """() => {
  const hud = document.querySelector('[data-testid="air-l11-hud"]');
  let cur = -1, colors = [], fill = null;
  if (hud) {
    const row = hud.children[1];
    if (row) Array.from(row.children).forEach((c, i) => {
      const cs = getComputedStyle(c); const bw = parseFloat(cs.borderTopWidth || '0');
      const inner = c.firstElementChild; colors.push(inner ? getComputedStyle(inner).backgroundColor : '?');
      if (bw > 0 && cs.borderTopColor !== 'rgba(0, 0, 0, 0)') cur = i;
    });
    const track = hud.children[3];
    if (track && track.firstElementChild) fill = track.firstElementChild.style.width;
  }
  const purple = Array.from(document.querySelectorAll('div')).some(d => (d.style.backgroundColor||'').includes('124, 58, 237'));
  return {cur, colors, fill, purple};
}"""

async def handle_prompts(choice_yes=True):
    if await cnt("air-coord-prompt"):
        await page.click('[data-testid="air-coord-yes"]' if choice_yes else '[data-testid="air-coord-no"]', force=True)
        print("  L2 coord prompt answered", "YES" if choice_yes else "NO")
        return "coord"
    if await cnt("air-mayday-accept"):
        await page.click('[data-testid="air-mayday-accept"]', force=True); print("  mayday accepted"); return "mayday"
    if await cnt("air-restart-btn"):
        await page.click('[data-testid="air-restart-btn"]', force=True); print("  engine relit"); return "restart"
    return None

async def climb_to(target, choice_yes=True):
    seen = set()
    for _ in range(40):
        L = await lvl()
        if L == target: return True
        if L == 2 and "coord" not in seen:
            # wait for the L2 coord prompt (~3s in) and answer it
            for _ in range(30):
                if await cnt("air-coord-prompt"): break
                await page.wait_for_timeout(200)
            if await cnt("air-coord-prompt"):
                print(f"  L2 coord prompt visible: True")
                await handle_prompts(choice_yes); seen.add("coord")
                await page.wait_for_timeout(400)
            else:
                print("  L2 coord prompt NOT seen within 6s"); seen.add("coord")
        r = await handle_prompts(choice_yes)
        if r: seen.add(r); await page.wait_for_timeout(300)
        await longpress("air-debug-next"); await page.wait_for_timeout(500)
        print(f"  -> level now {await lvl()}")
        if await cnt("air-l12-branch-modal"): return "modal"
    return False

async def start():
    await page.set_viewport_size({"width": 844, "height": 390})
    await page.wait_for_timeout(5000)
    cta = page.locator('[data-testid="throttle-brief-cta-air"]')
    if await cta.count(): await cta.click(force=True)
    else:
        await page.get_by_text("TAKE OFF", exact=True).click(force=True)
    await page.wait_for_timeout(6500)
    print("start level:", await lvl())

async def run_l11_sample(secs=6):
    for fx, name in [(0.95, "right"), (0.05, "left")]:
        await set_slider("mgc-bank-right", frac_x=fx); await page.wait_for_timeout(1500)
        await set_slider("mgc-bank-right", frac_x=0.5)
        p = await page.evaluate(PROBE); print(f"  L11 after bank {name}: cur={p['cur']} fill={p['fill']} purple={p['purple']}")

async def watch_l12(tag, maxs=30):
    t0 = time.time(); short = None; td = None
    while time.time() - t0 < maxs:
        b = await body(); t = time.time() - t0
        if short is None and ("DRONE ON SHORT FINAL" in b or "GEAR DOWN · DRONE HOT" in b):
            short = t; print(f"  [{tag}] short final at +{t:.1f}s  drone-hot badge={'GEAR DOWN · DRONE HOT' in b}")
            await page.screenshot(path=f".screenshots/{tag}_short.jpg", quality=40, full_page=False)
        if "Touchdown" in b or "Fuel exhausted" in b or "Debrief" in b:
            td = t; print(f"  [{tag}] game over at +{t:.1f}s : {GO_RE.findall(b)}")
            await page.wait_for_timeout(800)
            await page.screenshot(path=f".screenshots/{tag}_over.jpg", quality=40, full_page=False)
            return
        await page.wait_for_timeout(500)
    print(f"  [{tag}] no game over within {maxs}s")

async def l12_state(tag):
    b = await body()
    print(f"  [{tag}] modal={await cnt('air-l12-branch-modal')} l12hud={await cnt('air-l12-hud')} LOCKED={'HUD · LOCKED' in b} DEGRADED={'HUD · DEGRADED' in b} CORRIDOR={'CORRIDOR · HOLD GLIDE' in b} SIGNAL={'RUNWAY SIGNAL' in b} FUEL={'FUEL' in b}")

try:
    await start()
    await set_slider("mgc-throttle", frac_y=0.98)
    if MODE.startswith("modal"):
        await climb_to(11, True)
        b = await body(); print("L11 badge ok:", "LEVEL 11 / 12" in b, "brief:", "Sector map live" in b, "hud:", await cnt("air-l11-hud"), "SECTOR MAP" in b, "SILENT PASSAGE" in b)
        await page.screenshot(path=".screenshots/l11.jpg", quality=40, full_page=False)
        await run_l11_sample()
        await longpress("air-debug-next"); await page.wait_for_timeout(500)
        print("modal open:", await cnt("air-l12-branch-modal"), "title:", "Pick a re-entry version" in await body())
        s1 = re.findall(r"\d+", (await body()))[:0]
        b1 = await body(); await page.wait_for_timeout(3000); b2 = await body()
        print("paused (body unchanged 3s):", b1 == b2)
        await page.screenshot(path=".screenshots/modal.jpg", quality=40, full_page=False)
        tid = "air-l12-locked" if MODE == "modal_locked" else "air-l12-unlocked"
        await page.click(f'[data-testid="{tid}"]', force=True); await page.wait_for_timeout(1200)
        await l12_state(MODE)
        await page.screenshot(path=f".screenshots/{MODE}_l12.jpg", quality=40, full_page=False)
        await watch_l12(MODE)
    else:
        yes = MODE != "natural_no"
        if MODE == "replay_after_modal":
            await climb_to(11, True); await longpress("air-debug-next"); await page.wait_for_timeout(400)
            await page.click('[data-testid="air-l12-unlocked"]', force=True); await page.wait_for_timeout(800)
            await l12_state("preview-search"); await watch_l12("preview")
            await page.get_by_text("REPLAY").first.click(force=True); await page.wait_for_timeout(2500)
            cta = page.locator('[data-testid="throttle-brief-cta-air"]')
            if await cta.count(): await cta.click(force=True)
            await page.wait_for_timeout(6500); print("after replay level:", await lvl())
            await set_slider("mgc-throttle", frac_y=0.98)
        await climb_to(11, yes)
        print("on L11 — waiting for natural hand-off (no DBG)")
        await set_slider("mgc-bank-right", frac_x=0.5)
        t0 = time.time(); jams = 0; purple_samples = []
        while time.time() - t0 < 30:
            L = await lvl(); b = await body()
            p = await page.evaluate(PROBE) if L == 11 else None
            if p: purple_samples.append(p["purple"])
            if "JAMMED" in b: jams += 1
            if await cnt("air-l12-branch-modal"): print("  !! branch modal appeared on natural progression"); break
            if L == 12: print(f"  natural L12 at +{time.time()-t0:.1f}s"); break
            await page.wait_for_timeout(500)
        print(f"  L11 purple samples: {sum(purple_samples)}/{len(purple_samples)}  jam-text samples {jams}")
        await page.wait_for_timeout(1000)
        await l12_state(MODE)
        await page.screenshot(path=f".screenshots/{MODE}_l12.jpg", quality=40, full_page=False)
        await watch_l12(MODE)
except Exception as e:
    print("ERROR:", e)
    await page.screenshot(path=".screenshots/err.jpg", quality=40, full_page=False)
print("pageerrors:", logs[:5])
