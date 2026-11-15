# Innards L1->L12 standalone Playwright e2e (iteration 70). Run: python3 innards_l11_l12_i70.py <ideal|nobrace|siege>
# ideal  : beacon + both samples + rescue path + BRACE on each INCOMING  -> expect IDEAL ENDING
# nobrace: beacon + samples, never BRACE -> expect 3 HAZARD HIT, ESCORT LOST, "I almost didn't wake up at all."
# siege  : no beacon (checks BEACON MISSED), samples, throttle max at L8 -> siege + forensic quiz (answer 'a')
import asyncio, sys, time, re, os
from playwright.async_api import async_playwright

MODE = sys.argv[1] if len(sys.argv) > 1 else "ideal"
BASE = None
for line in open("/app/frontend/.env"):
    if line.startswith("EXPO_PUBLIC_BACKEND_URL="):
        BASE = line.split("=", 1)[1].strip().rstrip("/")
SHOTS = f"/app/tests/.shots_i70_{MODE}"
os.makedirs(SHOTS, exist_ok=True)
BR = '[data-testid="innards-brace-btn"]'
HP = '[data-testid="innards-escort-hp"]'
HA = '[data-testid="innards-hull-alert"]'
KICK = re.compile(r'MIRROR · T \d+s')

LOGGER = """() => {
  window.__log = []; window.__t0 = performance.now(); let last = {};
  setInterval(() => {
    const g = id => { const e = document.querySelector(`[data-testid="${id}"]`); return e ? e.innerText.replace(/\\n/g,' | ') : null; };
    const hp = document.querySelector('[data-testid="innards-escort-hp"]');
    let hpw = null; if (hp) { for (const d of hp.querySelectorAll('div')) { if (d.style && d.style.width && d.style.width.endsWith('%')) hpw = d.style.width; } }
    const caps = Array.from(document.querySelectorAll('svg text')).map(t=>t.textContent||'').filter(s=>/[a-z]/.test(s) && s.length>8).join(' / ');
    const sc = document.body.innerText.match(/SCORE\\s*(\\d+)/);
    const cur = {brief: g('innards-brief-banner'), hud: g('innards-hud-strip'), brace: g('innards-brace-btn'), hpw,
                 alert: g('innards-hull-alert'), cap: caps.slice(0,140), forensic: g('innards-forensic-card') ? 'ON' : null,
                 card: g('innards-gameover-card') ? 'ON' : null};
    for (const k in cur) { if (cur[k] !== last[k]) window.__log.push(`${((performance.now()-window.__t0)/1000).toFixed(1)} ${k}=${cur[k]}` + (k==='hud'||k==='brief' ? ` [score=${sc?sc[1]:'?'}]` : '')); }
    last = cur;
  }, 100);
}"""


async def vis(page, sel):
    try:
        return await page.is_visible(sel)
    except Exception:
        return False


async def main():
    errors = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        page = await b.new_page(viewport={"width": 844, "height": 390})
        page.on("pageerror", lambda e: errors.append("PAGEERROR: " + str(e)[:300]))
        page.on("console", lambda m: errors.append(f"{m.type}: {m.text[:300]}") if m.type in ("error", "warning") else None)
        await page.goto(f"{BASE}/salihub/innards", wait_until="networkidle", timeout=60000)
        await page.wait_for_selector('[data-testid="salihub-play-innards"]', timeout=30000)
        await page.click('[data-testid="salihub-play-innards"]', force=True)
        await page.wait_for_selector('[data-testid="throttle-brief-cta-innards"]', timeout=15000)
        await page.click('[data-testid="throttle-brief-cta-innards"]', force=True)
        await page.wait_for_selector('[data-testid="innards-hud-strip"]', timeout=15000)
        print("A: HUD at start =", await page.inner_text('[data-testid="innards-hud-strip"]'), flush=True)
        await page.evaluate(LOGGER)
        t0 = time.time()
        beacon_done = False; samples = set(); braced = 0; last_brace = 0
        l11_start = None; l12_start = None; shot11 = False; l12_shots = 0
        l8_start = None; siege_dragged = False; answered = set(); cd_samples = []
        while time.time() - t0 < 420:
            hud = await page.inner_text('[data-testid="innards-hud-strip"]') if await vis(page, '[data-testid="innards-hud-strip"]') else ""
            T = time.time() - t0
            if hud.startswith("L2/") and MODE != "siege" and not beacon_done and await vis(page, '[data-testid="innards-beacon-btn"]'):
                await page.click('[data-testid="innards-beacon-btn"]', force=True); beacon_done = True
                print(f"{T:.1f} beacon tapped", flush=True)
            if hud.startswith("L3/"):
                for k in ("mucosa", "chyme"):
                    if k not in samples and await vis(page, f'[data-testid="innards-sample-{k}"]'):
                        try:
                            await page.click(f'[data-testid="innards-sample-{k}"]', force=True, timeout=1500); samples.add(k)
                            print(f"{T:.1f} sample {k} tapped", flush=True)
                        except Exception as e:
                            print("sample click fail", k, e)
            if hud.startswith("L8/") and MODE == "siege":
                if l8_start is None:
                    l8_start = time.time()
                if not siege_dragged and time.time() - l8_start > 1.5:
                    bb = await page.locator('[data-testid="mgc-throttle"]').bounding_box()
                    if bb:
                        x = bb["x"] + bb["width"] / 2
                        await page.mouse.move(x, bb["y"] + bb["height"] - 2); await page.mouse.down()
                        for i in range(25):
                            await page.mouse.move(x, bb["y"] + bb["height"] - 2 - (bb["height"] - 4) * (i + 1) / 25)
                            await page.wait_for_timeout(30)
                        await page.mouse.up()
                        siege_dragged = True
                        print(f"{T:.1f} throttle dragged to max at L8", flush=True)
            if MODE == "siege" and await vis(page, '[data-testid="innards-forensic-opt-a"]'):
                txt = await page.inner_text('[data-testid="innards-forensic-card"]')
                key = txt[:60]
                if key not in answered:
                    answered.add(key)
                    print(f"{T:.1f} forensic card: {txt[:200]!r}", flush=True)
                    await page.wait_for_timeout(600)
                    await page.click('[data-testid="innards-forensic-opt-a"]', force=True)
                    print(f"{T:.1f} answered a", flush=True)
            if hud.startswith("L11/"):
                if l11_start is None:
                    l11_start = time.time(); print(f"{T:.1f} L11 start", flush=True)
                el = time.time() - l11_start
                if not shot11 and el > 4:
                    shot11 = True
                    await page.screenshot(path=f"{SHOTS}/l11.jpg", quality=40)
                    print(f"L11 brace visible={await vis(page, BR)} hp visible={await vis(page, HP)} bbox={await page.locator(BR).bounding_box()}", flush=True)
                brief = await page.inner_text('[data-testid="innards-brief-banner"]') if await vis(page, '[data-testid="innards-brief-banner"]') else ""
                if MODE != "nobrace" and "INCOMING" in brief and braced < 3 and time.time() - last_brace > 5:
                    await page.wait_for_timeout(300)
                    dis = await page.get_attribute(BR, "aria-disabled")
                    await page.click(BR, force=True); braced += 1; last_brace = time.time()
                    print(f"{T:.1f} L11+{el:.1f} BRACE tap #{braced} aria-disabled-before={dis}", flush=True)
                    await page.wait_for_timeout(300)
                    print(f"   btn={await page.inner_text(BR)!r} aria-disabled={await page.get_attribute(BR, 'aria-disabled')}", flush=True)
                    if braced == 1:
                        # Try a re-tap during active + cooldown; should be ignored
                        await page.click(BR, force=True)
                        for _ in range(12):
                            await page.wait_for_timeout(350)
                            cd_samples.append((await page.inner_text(BR)).replace("\n", " "))
                        print("   brace label samples:", cd_samples, flush=True)
            if hud.startswith("L12/"):
                if l12_start is None:
                    l12_start = time.time(); print(f"{T:.1f} L12 start HUD={hud}", flush=True)
                el = time.time() - l12_start
                if (l12_shots == 0 and el > 3.0) or (l12_shots == 1 and el > 9.0):
                    await page.screenshot(path=f"{SHOTS}/l12_{l12_shots}.jpg", quality=40); l12_shots += 1
                    body = await page.inner_text("body")
                    html = await page.content()
                    print(f"L12 shot{l12_shots}: cockpit THR/DEPTH present={'THR' in body and 'DEPTH' in body}; brace={await vis(page, BR)}; escortHp={await vis(page, HP)}; hullAlert={await vis(page, HA)}; MIRROR kicker={bool(KICK.search(html))}", flush=True)
            if await vis(page, '[data-testid="innards-gameover-card"]'):
                print(f"{T:.1f} GAMEOVER card visible", flush=True)
                await page.wait_for_timeout(1000)
                print("CARD:", (await page.inner_text('[data-testid="innards-gameover-card"]')).replace("\n", " | ")[:700], flush=True)
                await page.screenshot(path=f"{SHOTS}/gameover.jpg", quality=40)
                break
            await page.wait_for_timeout(120)
        log = await page.evaluate("() => window.__log")
        print("==== LOG (non-brace) ====")
        print("\n".join(l for l in log if " brace=" not in l))
        br = [l for l in log if " brace=" in l]
        print("==== BRACE label changes (first 10 / last 5) ====", len(br))
        print("\n".join(br[:10])); print("..."); print("\n".join(br[-5:]))
        print("==== ERRORS ====", len(errors))
        for e in errors[:25]:
            print(e)
        await b.close()

asyncio.run(main())
