# Innards L1->L10 full idle autoplay (iteration 68). Paste body into browser_automation.
# 844x390 landscape. No throttle input. Taps L3 sample pods, does NOT tap beacon,
# does NOT answer L10 forensic quiz (checks 40s auto-advance). Then REMATCH -> L1.
import re, time
await page.set_viewport_size({"width": 844, "height": 390})
errs = []
page.on("pageerror", lambda e: errs.append("PAGEERR " + str(e)))
page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)

async def snap():
    return await page.evaluate("""() => {
      const q = s => document.querySelector(`[data-testid="${s}"]`);
      const hud = q('innards-hud-strip'); const t = document.body.innerText;
      const sc = t.match(/SCORE\\s*(\\d+)/); const lv = t.match(/LEVEL\\s*(\\d+)\\s*\\/\\s*(\\d+)/);
      const br = q('innards-brief-banner'); const ha = q('innards-hull-alert');
      const pods = [...document.querySelectorAll('[data-testid^="innards-sample-"]')].map(e=>e.getAttribute('data-testid'));
      return {hud: hud?hud.innerText:'-', score: sc?+sc[1]:null, lvl: lv?lv[0].replace(/\\s+/g,' '):null,
        brief: br?br.innerText:null, hullAlert: ha?ha.innerText:null, pods,
        hull: !!q('innards-hull-bar'), sec: q('innards-secondary-bar')?q('innards-secondary-bar').innerText.replace(/\\n/g,' '):null,
        forensic: q('innards-forensic-card')?q('innards-forensic-card').innerText.replace(/\\n/g,' | '):null,
        card: !!q('innards-gameover-card')};
    }""")

try:
    await page.goto("http://localhost:3000/salihub/innards", wait_until="networkidle")
    await page.wait_for_timeout(2500)
    await page.click('[data-testid="salihub-play-innards"]', force=True)
    await page.wait_for_timeout(1500)
    print("URL:", page.url)
    s = await snap(); print("BOOT header:", s["lvl"], "| hud:", s["hud"])
    if await page.locator('[data-testid="throttle-brief-cta-innards"]').count():
        await page.click('[data-testid="throttle-brief-cta-innards"]', force=True)
        print("tapped SWALLOW brief CTA")
    await page.wait_for_timeout(300)
    s = await snap(); print("START header:", s["lvl"], "| hud:", s["hud"])
    t0 = time.time(); last = None; seen_brief = set(); lvl_t = {}; shots = set(); forensic_seen = None
    for i in range(620):
        await page.wait_for_timeout(500)
        t = time.time() - t0
        s = await snap()
        key = s["hud"]
        m = re.match(r"L(\d+)/", key or "")
        L = int(m.group(1)) if m else None
        if L and L not in lvl_t:
            lvl_t[L] = round(t, 1)
            print(f"[{t:6.1f}s] ENTER {key} header={s['lvl']} score={s['score']} hull={s['hull']} sec={s['sec']}")
        if s["brief"] and s["brief"] not in seen_brief:
            seen_brief.add(s["brief"]); print(f"[{t:6.1f}s]   brief: {s['brief']} (score={s['score']})")
        if s["hullAlert"] and ("HA" + s["hullAlert"]) not in seen_brief:
            seen_brief.add("HA" + s["hullAlert"]); print(f"[{t:6.1f}s]   hullAlert: {s['hullAlert']}")
        if s["pods"]:
            for p in s["pods"]:
                b = s["score"]
                if ("shot" + p) not in shots:
                    shots.add("shot" + p)
                    await page.screenshot(path=f".screenshots/i68_l3_{p}.png", quality=40, full_page=False)
                    print(f"[{t:6.1f}s]   POD visible {p} bbox={await page.locator(f'[data-testid=\"{p}\"]').bounding_box()}")
                try:
                    await page.click(f'[data-testid="{p}"]', force=True, timeout=1500)
                    await page.wait_for_timeout(250)
                    s2 = await snap(); print(f"[{t:6.1f}s]   TAPPED {p}: score {b}->{s2['score']} brief={s2['brief']} pods={s2['pods']}")
                except Exception as e:
                    print("pod tap err", e)
        if L and L not in shots and t - lvl_t[L] > 4:
            shots.add(L); await page.screenshot(path=f".screenshots/i68_L{L}.png", quality=40, full_page=False)
        if s["forensic"] and forensic_seen is None:
            forensic_seen = t; print(f"[{t:6.1f}s]   FORENSIC CARD: {s['forensic']}")
            await page.screenshot(path=".screenshots/i68_L10_forensic.png", quality=40, full_page=False)
            for tid in ["a", "b", "c"]:
                print("   opt", tid, await page.locator(f'[data-testid="innards-forensic-opt-{tid}"]').bounding_box())
        if L == 9 and "L9hull" not in shots and s["sec"] is None and t - lvl_t[9] > 10:
            shots.add("L9hull"); print(f"[{t:6.1f}s]   L9 mid: hull={s['hull']} sec={s['sec']}")
        if s["card"]:
            print(f"[{t:6.1f}s] GAMEOVER CARD (L10 entered at {lvl_t.get(10)})")
            break
    print("LEVEL TIMES:", lvl_t)
    await page.wait_for_timeout(800)
    if await page.locator('[data-testid="innards-gameover-card"]').count():
        print("CARD:", (await page.locator('[data-testid="innards-gameover-card"]').inner_text()).replace("\n", " | "))
        await page.screenshot(path=".screenshots/i68_card.png", quality=40, full_page=False)
        tel = await page.evaluate("() => { try { return localStorage.getItem('mee.innards.telemetry.v1') } catch(e) { return 'ERR' } }")
        print("TELEMETRY:", (tel or 'null')[:900])
        await page.click('[data-testid="innards-gameover-rematch"]', force=True)
        await page.wait_for_timeout(1200)
        if await page.locator('[data-testid="throttle-brief-cta-innards"]').count():
            print("rematch shows brief again"); await page.click('[data-testid="throttle-brief-cta-innards"]', force=True)
        await page.wait_for_timeout(1500)
        s = await snap(); print("AFTER REMATCH:", s["hud"], s["lvl"], "score", s["score"], "card", s["card"])
        await page.screenshot(path=".screenshots/i68_rematch.png", quality=40, full_page=False)
except Exception as e:
    print("ERROR:", e)
    await page.screenshot(path=".screenshots/i68_err.png", quality=40, full_page=False)
print("ERRORS:", [e for e in errs if "useNativeDriver" not in e][:10])
