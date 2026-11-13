# Innards (SALIHUB) Phase A E2E — paste body into browser_automation (page provided).
# Landscape 844x390. Flow: start screen -> Play -> L1 (8s) -> L2 (beacon window 5s, surge, 14s) -> debrief.
# Run 1 (TAP_BEACON=False): checks beacon auto-hides after 5s window.
TAP_BEACON = False
await page.set_viewport_size({"width": 844, "height": 390})
errs = []
page.on("pageerror", lambda e: errs.append(str(e)))
page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)

async def hud():
    return await page.evaluate("""() => { const el=document.querySelector('[data-testid="innards-hud-strip"]');
      const t=document.body.innerText; const s=t.match(/SCORE\\s*(\\d+)/);
      return `${el?el.innerText:'-'} S=${s&&s[1]}`; }""")

try:
    await page.goto("http://localhost:3000/salihub/innards", wait_until="networkidle")
    await page.wait_for_timeout(2500)
    txt = await page.evaluate("() => document.body.innerText")
    print("START has V.3 Studio:", "V.3 Studio" in txt, "| HIGH SCORES:", "HIGH SCORES" in txt)
    print("HS block:", txt[txt.find("HIGH SCORES"):][:160].replace("\n", " | "))
    print("svg count:", await page.locator("svg").count())
    await page.screenshot(path=".screenshots/innards_start.png", quality=40, full_page=False)
    await page.click('[data-testid="salihub-play-innards"]', force=True)
    await page.wait_for_timeout(800)
    print("URL:", page.url)
    t0 = await page.evaluate("() => performance.now()")
    l2_at = None; beacon_seen_at = None; beacon_gone_at = None; tapped = False; card_at = None
    shot_l1 = shot_l2 = shot_surge = False
    for i in range(60):
        await page.wait_for_timeout(500)
        t = (await page.evaluate("() => performance.now()") - t0) / 1000
        h = await hud()
        banner = await page.locator('[data-testid="innards-brief-banner"]').all_inner_texts()
        bvis = await page.locator('[data-testid="innards-beacon-btn"]').count() > 0
        print(f"t={t:.1f}s {h} beacon={bvis} banner={banner}")
        if not shot_l1 and t > 2:
            await page.screenshot(path=".screenshots/innards_l1.png", quality=40, full_page=False); shot_l1 = True
        if l2_at is None and "L2/9" in h:
            l2_at = t
        if bvis and beacon_seen_at is None:
            beacon_seen_at = t
            await page.screenshot(path=".screenshots/innards_l2_beacon.png", quality=40, full_page=False)
            if TAP_BEACON:
                await page.click('[data-testid="innards-beacon-btn"]', force=True); tapped = True
                await page.wait_for_timeout(200)
                print("AFTER TAP banner:", await page.locator('[data-testid="innards-brief-banner"]').all_inner_texts(), await hud())
        if beacon_seen_at and not bvis and beacon_gone_at is None:
            beacon_gone_at = t
        if l2_at and not shot_surge and t - l2_at > 5.8:
            await page.screenshot(path=".screenshots/innards_l2_surge.png", quality=40, full_page=False); shot_surge = True
        if await page.locator('[data-testid="innards-gameover-card"]').count():
            card_at = t; break
    print(f"SUMMARY l2_at={l2_at} beacon_seen={beacon_seen_at} beacon_gone={beacon_gone_at} card_at={card_at}")
    if card_at:
        await page.wait_for_timeout(600)
        print("CARD:", (await page.locator('[data-testid="innards-gameover-card"]').inner_text()).replace("\n", " | "))
        await page.screenshot(path=".screenshots/innards_card.png", quality=40, full_page=False)
        for tid in ["innards-gameover-rematch", "innards-gameover-replay", "innards-gameover-exit"]:
            print(tid, await page.locator(f'[data-testid="{tid}"]').bounding_box())
        print("card box", await page.locator('[data-testid="innards-gameover-card"]').bounding_box())
except Exception as e:
    print("ERR", e)
    await page.screenshot(path=".screenshots/innards_err.png", quality=40, full_page=False)
print("ERRORS:", errs[:10])
