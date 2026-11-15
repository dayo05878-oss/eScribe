# Space Elite polish (iteration 53): L12 branch-modal pause + Starfield Finale + stacked recap moment rows.
# Paste into browser_automation, page_url = <EXPO_PUBLIC_BACKEND_URL>/salihub/space/play, viewport 844x390.
import re, time, hashlib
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

async def dbg_label():
    return (await page.locator('[data-testid="space-debug-next"]').inner_text()).strip()

async def shake():
    for i in range(16):
        await set_slider("mgc-bank-right", frac_x=0.05 if i % 2 else 0.95); await page.wait_for_timeout(50)
    await set_slider("mgc-bank-right", frac_x=0.5)

# Fingerprint of every absolutely-positioned element rect (sprites, ship, creatures) to detect hidden motion.
FP_JS = """() => { const out=[]; document.querySelectorAll('div').forEach(d=>{ const s=getComputedStyle(d);
  if(s.position==='absolute'){ const r=d.getBoundingClientRect(); out.push(Math.round(r.x)+','+Math.round(r.y)+','+Math.round(r.width)); } });
  return out.join('|'); }"""
STREAK_JS = """() => { const t=[...document.querySelectorAll('div')].find(d=>d.textContent==='TOUCHDOWN' && d.children.length===0);
  if(!t) return null; let v=t; while(v && v.children.length<20) v=v.parentElement; if(!v) return 'noveil';
  const ws=[...v.children].map(c=>c.getBoundingClientRect()).filter(r=>true); const st=[...v.children].slice(0,24).map(c=>parseFloat(c.style.width)||c.offsetWidth);
  const bg=getComputedStyle(v).backgroundColor; return {n:v.children.length, avgW: st.reduce((a,b)=>a+b,0)/st.length, bg}; }"""

try:
    await page.set_viewport_size({"width": 844, "height": 390})
    await page.wait_for_timeout(5000)
    cta = page.locator('[data-testid="throttle-brief-cta-space"]')
    if await cta.count(): await cta.click(force=True)
    await page.wait_for_timeout(6300)
    await set_slider("mgc-pitch", frac_y=0.5)
    # Jump to L11
    for _ in range(13):
        if "L12" in await dbg_label(): break
        if await page.locator('[data-testid="space-coord-lock"]').count():
            await page.click('[data-testid="space-coord-lock"]', force=True)
        await longpress("space-debug-next"); await page.wait_for_timeout(150)
    print("on:", re.search(r"LVL (\d+)", await body()).group(0)); await page.wait_for_timeout(3000)
    # ---- FEATURE 2: modal pause ----
    await longpress("space-debug-next"); await page.wait_for_timeout(400)
    print("modal open:", await page.locator('[data-testid="space-l12-locked"]').count())
    b0 = await body(); fp0 = await page.evaluate(FP_JS); s0 = hashlib.md5(await page.screenshot(type="jpeg", quality=40)).hexdigest()
    await page.screenshot(path=".screenshots/i53_modal_t0.jpg", quality=40, full_page=False)
    await page.wait_for_timeout(3200)
    b1 = await body(); fp1 = await page.evaluate(FP_JS)
    await page.screenshot(path=".screenshots/i53_modal_t3.jpg", quality=40, full_page=False)
    hud = lambda b: (re.search(r"LVL (\d+)", b).group(0) if re.search(r"LVL (\d+)", b) else None, re.search(r"SCORE\s*(\d+)", b).group(0) if re.search(r"SCORE\s*(\d+)", b) else None, re.search(r"LIVES\s*(\d+)", b).group(0) if re.search(r"LIVES\s*(\d+)", b) else None)
    print("HUD t0:", hud(b0), "| t+3.2:", hud(b1), "| body text identical:", b0 == b1)
    a, c = fp0.split("|"), fp1.split("|")
    print("abs rects t0/t3:", len(a), len(c), "changed:", len(set(a) ^ set(c)))
    if b0 != b1:
        import difflib; print("diff:", [l for l in difflib.ndiff(b0.split("\n"), b1.split("\n")) if l[:1] in "+-"][:12])
    await page.click('[data-testid="space-l12-locked"]', force=True); await page.wait_for_timeout(300)
    print("after pick:", hud(await body()), "modal gone:", await page.locator('[data-testid="space-l12-locked"]').count() == 0)
    # ---- FEATURE 3: touchdown flourish ----
    await set_slider("mgc-pitch", frac_y=0.5); await set_slider("mgc-throttle", frac_y=0.98)
    L0 = time.time(); last = None; shook = 0; td_first = None; samples = []; recap_t = None; shots = 0
    while time.time() - L0 < 45:
        b = await body(); t = time.time() - L0
        keys = tuple(k for k in ["CANOPY BLIND", "PLASMA SHEATH", "EVASIVE MANEUVERS", "TOUCHDOWN", "MISSION REPLAY"] if k in b)
        st = (hud(b), keys)
        if st != last: print(f"L12+{t:4.1f}", st); last = st
        if ("CANOPY BLIND" in b or "EVASIVE MANEUVERS" in b) and shook < 4 and td_first is None:
            await shake(); shook += 1
        sd = await page.evaluate(STREAK_JS)
        if sd and sd != "noveil":
            if td_first is None: td_first = t
            samples.append((round(t - td_first, 2), round(sd["avgW"], 1), sd["n"], sd["bg"], "MISSION REPLAY" in b))
            if shots < 2 and (t - td_first > (0.3 if shots == 0 else 1.6)):
                await page.screenshot(path=f".screenshots/i53_flourish_{shots}.jpg", quality=40, full_page=False); shots += 1
        if await page.locator('[data-testid="space-replay"]').count():
            recap_t = t; break
        await page.wait_for_timeout(120)
    print("flourish samples (dt, avgStreakW, children, bg, recapVisible):", samples)
    if td_first is not None and recap_t is not None: print(f"flourish -> recap gap: {recap_t - td_first:.2f}s")
    await page.wait_for_timeout(600); b = await body()
    i = b.find("MISSION REPLAY"); print("RECAP:", b[i:i + 600].replace("\n", " | "))
    print("TOUCHDOWN text on recap:", "TOUCHDOWN" in b and "Locked descent" in b)
    # ---- FEATURE 1: stacked moment rows ----
    rows = await page.evaluate("""() => { const out=[]; document.querySelectorAll('div').forEach(d=>{
        if(d.children.length===2 && /^(LONG DARK|TAGON HIVE|HOME COORDS)/.test(d.children[0].textContent||'')){
          const a=d.children[0].getBoundingClientRect(), b=d.children[1].getBoundingClientRect();
          out.push({label:d.children[0].textContent, lh:Math.round(a.height), lw:Math.round(a.width), ltop:Math.round(a.top), dtop:Math.round(b.top), lbot:Math.round(a.bottom), detail:(d.children[1].textContent||'').slice(0,60), dh:Math.round(b.height)}); } });
        return out; }""")
    for r in rows: print("ROW", r)
    await page.screenshot(path=".screenshots/i53_recap.jpg", quality=40, full_page=False)
    # scroll recap card to see moments if offscreen
    await page.locator('[data-testid="space-replay"]').scroll_into_view_if_needed()
    await page.screenshot(path=".screenshots/i53_recap_replaybtn.jpg", quality=40, full_page=False)
    # ---- REPLAY reset ----
    await page.click('[data-testid="space-replay"]', force=True); await page.wait_for_timeout(1500)
    b = await body()
    print("after REPLAY:", hud(b), "TOUCHDOWN residual:", "TOUCHDOWN" in b, "recap residual:", "MISSION REPLAY" in b)
    await page.wait_for_timeout(3000); b = await body()
    print("after REPLAY+3s:", hud(b), "TOUCHDOWN residual:", "TOUCHDOWN" in b)
    await page.screenshot(path=".screenshots/i53_after_replay.jpg", quality=40, full_page=False)
except Exception as e:
    print("ERR", e)
print("errors:", logs[:5])
