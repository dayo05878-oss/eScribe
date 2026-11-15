# Space Elite L10-L12 playwright scenario (iteration 52 re-verification). Paste into browser_automation,
# page_url = <EXPO_PUBLIC_BACKEND_URL>/salihub/space/play, viewport 844x390.
# MODE: "l12_locked" (shake) | "l12_unlocked" (pitch 0, no shake -> one-shot plasma + corridor grace + touchdown
#         score delta: final recap SCORE - last HUD SCORE should be ~= HOME COORDS bonus, NOT 2x)
#       | "l12_die_plasma" (unlocked, bleed 2 lives, then die during plasma -> recap overlay / EVASIVE check)
#       | "natural_10_12" (jump to L10, play naturally through L11 slingshot into L12)
#       | "debug_10_12" (jump to L10, sit DWELL s, jump L11, sit DWELL s, jump -> L12 modal LOCKED, die via pitch)
#  Debug quick-jumps (150ms per level) in l12_* modes also pass through L10/L11 -> LONG DARK/TAGON HIVE expected.
import re, time
MODE = "l12_locked"
DWELL = 4000
logs = []
page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))

async def longpress(tid):
    box = await page.locator(f'[data-testid="{tid}"]').bounding_box()
    await page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    await page.mouse.down(); await page.wait_for_timeout(650); await page.mouse.up()

async def set_slider(tid, frac_x=None, frac_y=None):
    # mgc-throttle: frac_y 0.01 = max, 0.98 = floor. mgc-bank-right: frac_x 0.95 = +1 (right).
    box = await page.locator(f'[data-testid="{tid}"]').first.bounding_box()
    x = box["x"] + box["width"] * (0.5 if frac_x is None else frac_x)
    y = box["y"] + box["height"] * (0.5 if frac_y is None else frac_y)
    await page.mouse.move(x, y); await page.mouse.down()
    await page.mouse.move(x + 1, y + 1); await page.mouse.move(x, y); await page.mouse.up()

async def body():
    return await page.inner_text("body")

async def dbg_label():
    return (await page.locator('[data-testid="space-debug-next"]').inner_text()).strip()

async def jump_until(label_contains):
    for _ in range(13):
        if label_contains in await dbg_label(): return True
        if await page.locator('[data-testid="space-coord-lock"]').count():
            await page.click('[data-testid="space-coord-lock"]', force=True)
        await longpress("space-debug-next"); await page.wait_for_timeout(150)
        if await page.locator('[data-testid="space-l12-locked"]').count(): return "modal"
    return False

async def shake():
    for i in range(16):
        await set_slider("mgc-bank-right", frac_x=0.05 if i % 2 else 0.95); await page.wait_for_timeout(50)
    await set_slider("mgc-bank-right", frac_x=0.5)

try:
    await page.set_viewport_size({"width": 844, "height": 390})
    await page.wait_for_timeout(5000)
    cta = page.locator('[data-testid="throttle-brief-cta-space"]')
    if await cta.count(): await cta.click(force=True)
    await page.wait_for_timeout(6300)
    await set_slider("mgc-pitch", frac_y=0.5)
    if MODE.startswith("l12"):
        r = await jump_until("NEVER")
        print("modal:", r)
        tid = "space-l12-locked" if MODE == "l12_locked" else "space-l12-unlocked"
        await page.click(f'[data-testid="{tid}"]', force=True)
        if MODE == "l12_die_plasma":
            await set_slider("mgc-pitch", frac_y=0.02)
    elif MODE == "debug_10_12":
        await jump_until("L11"); print("on L10, dwell"); await page.wait_for_timeout(DWELL)
        await longpress("space-debug-next"); await page.wait_for_timeout(300)
        print("after jump:", re.search(r"LVL (\d+)", await body()).group(0)); await page.wait_for_timeout(DWELL)
        await longpress("space-debug-next"); await page.wait_for_timeout(300)
        print("modal open:", await page.locator('[data-testid="space-l12-locked"]').count())
        await page.click('[data-testid="space-l12-locked"]', force=True)
        await set_slider("mgc-pitch", frac_y=0.02)
    else:
        await jump_until("L11")
        await set_slider("mgc-bank-right", frac_x=0.82)
    await set_slider("mgc-throttle", frac_y=0.98)
    L0 = time.time(); last = None; shook = 0; burned = False; last_hud_score = None
    plasma_on = False; plasma_starts = []; sling_seen = []; die_phase = 0
    l12_at = None if not MODE.startswith("l12") else 0.0
    while time.time() - L0 < 95:
        b = await body()
        t = time.time() - L0
        m = re.search(r"LVL (\d+)", b)
        lives = re.search(r"LIVES\s*(\d+)", b)
        sc = re.search(r"SCORE\s*(\d+)", b)
        if sc and "MISSION REPLAY" not in b: last_hud_score = int(sc.group(1))
        lv = m.group(1) if m else None
        if lv == "12" and l12_at is None: l12_at = t
        keys = tuple(k for k in ["CANOPY BLIND", "SIGNAL RETURNING", "PLASMA SHEATH", "EVASIVE MANEUVERS", "CLUSTER AWAKE",
                                 "SLINGSHOT · BURN", "CLEAN BURN", "WEAK BURN", "MISSED THE WINDOW", "HUD · LOCKED",
                                 "HUD · DEGRADED", "LONG DARK", "RE-ENTRY"] if k in b)
        st = (lv, lives.group(1) if lives else None, keys)
        if st != last:
            rel = f" L12+{t-l12_at:4.1f}" if l12_at is not None else ""
            print(f"+{t:4.1f}s{rel}", st, "hud", last_hud_score); last = st
        veil = await page.get_by_text("CANOPY BLIND · SHAKE IT OFF", exact=True).count() + await page.get_by_text("SIGNAL RETURNING", exact=True).count()
        if veil and not plasma_on: plasma_starts.append(round(t - (l12_at or 0), 1))
        plasma_on = bool(veil)
        if "SLINGSHOT · BURN" in b and not burned:
            sling_seen.append(round(t, 1)); await set_slider("mgc-throttle", frac_y=0.01); burned = True
        if "CLEAN BURN" in b or "WEAK BURN" in b:
            await set_slider("mgc-throttle", frac_y=0.98)
        if MODE == "l12_die_plasma":
            if die_phase == 0 and lives and lives.group(1) == "1":
                await set_slider("mgc-pitch", frac_y=0.5); die_phase = 1; print("recentred at 1 life")
            if die_phase == 1 and veil:
                await set_slider("mgc-pitch", frac_y=0.02); die_phase = 2; print("pitch hard during plasma")
        elif MODE not in ("l12_unlocked", "debug_10_12") and ("CANOPY BLIND" in keys or "EVASIVE MANEUVERS" in keys) and shook < 4:
            await shake(); shook += 1
        if await page.locator('[data-testid="space-replay"]').count():
            await page.wait_for_timeout(600); b = await body()
            i = b.find("MISSION REPLAY"); print("RECAP:", b[i:i + 700].replace("\n", " | "))
            print("overlay text on recap:", [k for k in ["PLASMA SHEATH", "CANOPY BLIND", "SIGNAL RETURNING", "EVASIVE MANEUVERS"] if k in b])
            print("elite lines:", [k for k in ["LONG DARK", "TAGON HIVE", "HOME COORDS"] if k in b])
            fin = re.search(r"MISSION REPLAY[\s\S]*?SCORE\s*(\d+)", b)
            hb = re.search(r"HOME COORDS[^\n]*\n?[^\n]*?\+(\d+)", b)
            if fin and last_hud_score is not None:
                print(f"last HUD score {last_hud_score} | final {fin.group(1)} | delta {int(fin.group(1)) - last_hud_score} | L12 bonus {hb.group(1) if hb else None}")
            break
        await page.wait_for_timeout(250)
    print("plasma veil starts (s after L12 entry):", plasma_starts, "| slingshot seen at:", sling_seen)
    await page.screenshot(path=f".screenshots/space_{MODE}_end.jpg", quality=40, full_page=False)
except Exception as e:
    print("ERR", e)
print("errors:", logs[:5])
