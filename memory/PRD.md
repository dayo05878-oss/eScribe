# MEE — Product Requirements (rolling)

Latest working session (June 2026):

High Seas minigame expansion (Levels 1–12):

1. Scoring: podium 30/20/10, fastest-lap 30/20, buoy clip −25, every 7 laps add raw avg knots as points.
2. Visuals: realistic sea (animated swells, foam, wake trail, depth gradient).
3. L1–L9 tweaks: L2 5-second coord-lock is a persistent save flag (not a fail), L6 is clean precision only (no contact).
4. L10 Blind Water: no mirrors, stereo-pan sonar, proximity arc, radio calls, silent-overtake bonus.
5. L11 The Grudge: 3-lap duel, rival mirrors player's past overtakes (user picked: contact history, throttle aggression on straights, overtake side preference, late-braking into buoys), hull damage model, radio grievance.
6. L12 The Long Way Back: four endings branched by L2 lock + L11 damage, fuel as the clock, fight or flight vs the L11 rival.

Scoring + overlays + realistic sea are shipped and screenshot-verified. L10–L12 are the next phases.

Older product goals (unchanged): FreeType document editor, SALIHUB vehicle minigame hub (Space ✅, Air ✅, Land ✅, Innards ✅, High Seas IN PROGRESS, Fire / Flight / Fight pending).

App-wide chunky scrollbar (Iteration 90):

1. Unmissable orange 20px-wide track on the right rail with a draggable orange thumb carrying grip dots, used app-wide.
2. Tap-to-jump on the track centres the thumb on the tap; thumb-drag scrubs 1:1; thumb-drag-release no longer snaps to top.
3. Fix is centralised in `src/components/scrollbar-overlay.tsx` so both `AppScrollView` and `AppFlatList` wrappers inherit it, which covers Documents library, Fonts, Templates picker, Settings, Licences, Editor meta sheets, Covers, Home templates list, Environment list, and every other list in the app.
4. SALIHUB landing page reuses the same visual language inline (same orange, same thickness, same grip dots).

Space minigame launch overhaul (Iteration 89):

1. Launchpad is positioned 1000 ft underground. Pre-arm view shows the ship sitting in the shaft with pad floor + storage crates + control console below, piping bundles with valve wheels above, work platforms + worker silhouettes, more pipes with exhaust vents, two dormant adjacent vessels, and surface blast doors at the top of the shaft.
2. Entire scene is STATIC until the writer opens the throttle (> 10%). A prominent "T-5 · HOLD — OPEN THROTTLE TO ENGAGE LAUNCH" prompt sits at the top of the viewport.
3. When throttle crosses the threshold the countdown ticks 5 → 0 (LIFTOFF). The ship then climbs for 3 seconds: underground structures scroll downward past the camera, the hatch opens, dawn sky + greenery flash through, atmospheric blue peaks, finally orbit (black sky + Earth disc).
4. Pause button halts the countdown + ascent at any point.

Space launch fuel & hatch polish (Iteration 90):

1. Pre-launch fuel-loading vignette: FUEL LOAD gauge on the engage prompt animates 72→98% continuously; pad console LEDs sweep (green→amber→red cycle); horizontal pipe shows a golden bubble travelling left→right; vertical risers show fuel bubbles travelling bottom→up toward the ship; umbilical plume at the ship base glows + pulses in orange.
2. Hatch grind SFX: during ascent progress 0.38→0.50 the blast doors slide apart with mechanical shake (both halves jitter in anti-phase), golden sparks puff from each scraping edge, a growing sunlight bleed floods the shaft above, chevron rails stay on the doors. Audibly a `launch` thud fires once when the doors begin opening then rapid `alert` ticks + 12 Hz haptic selection ticks for the open duration — reads as scraping metal on device.

Space launch umbilical-retract + hatch camera shake (Iteration 91):

1. Umbilical retract: at LIFTOFF (ascent > 0) the orange fuel plume + ship-side bulb snap away over ~240ms. The left end slides right toward the console, the whole whip sags down, a mid-segment sine bobble gives it a cable-whip, and the ship-side bulb shrinks + fades. A one-shot bright snap flash (yellow burst with 8 radiating sparks) fires at the ship base. Stage brackets simultaneously swing outward + tilt + drop so they read as releasing.
2. Hatch camera shake: when ascent crosses HATCH_OPEN_START the cockpit rumble gets a one-shot 2.2× RUMBLE_AMP_PX kick decaying over 500ms on top of the regular launch rumble envelope. Combined with the launch beep thud + 12 Hz haptic grind already shipped, the shaft punch-through now reads physically on device.

Space sprite scale + life-loss readout (Iteration 92):

1. Sprite sizes bumped 2.5–3× so asteroids/satellites/debris read as *massive* on phone viewports: large rocks 75–115 px, small rocks 42–58 px, satellites 50–68 px, debris 32–46 px. Collision radii follow sp.size automatically.
2. Sprite art beefed up to match the new scale: rocks get a craggy 9-point jagged silhouette with inset lighter polygon, 3 visible craters with dark pits, rim highlight. Satellites get wider solar panels with 3 grid lines each side, a taller body with inner highlight, dish antenna with post, and a blinking orange/red indicator light. Debris keeps its polygon but adds yellow/black hazard stripes + 3 rivet dots. All non-ink sprites get a faint colored warning halo.
3. Life-loss banner: the instant anything shaves a life off the HUD a big red card centres with "−1 LIFE" (42 px, red glow), the hit kind ("LARGE ASTEROID HIT" / "ASTEROID HIT" / "SATELLITE HIT" / "SPACE DEBRIS HIT" / "QUASAR BURST HIT"), and "N LIVES REMAINING". Auto-dismisses after 1.4 s and is re-triggerable for back-to-back hits.

Space coord-lock max-update-depth fix (Iteration 93):

1. Max-update-depth crash on reaching orbit / L2 lock prompt resolved. The game-loop RAF was calling `setCoordTimerLeft(left)` with a float on every frame while the L2 coord-lock prompt was active — ~60 Hz state updates that, combined with `setFrame` and the level-sync `setLevelN` also firing on the same frame during the orbit transition, pushed React's nested-update guard on Android/Hermes past its limit.
2. Fix: gate the `setCoordTimerLeft` call so it only fires when the DISPLAYED integer second (`Math.ceil(left)`) actually ticks down. The underlying countdown clock still runs at 60 Hz via refs; only the React state update is throttled to one per second. Reduces setState pressure during the L2 prompt from ~60/s to ~1/s with no visible change on screen.
3. Added `lastCoordDisplayedRef` to track the last integer-second pushed into state. Reset to `COORD_WINDOW_SEC` when the level-entry effect reopens the prompt so the first tick still fires.

Space orbit crash + LOCK IT tap fix (Iteration 93b):

1. "Maximum update depth exceeded" at orbit / L2 lock prompt root cause identified and fixed: the launch tick was pre-seeding `lastConsoleLevelRef.current = 2` before the MGC console's own state round-trip had completed. On the very first game-loop step after orbit, the stale `state.level = 1` prop still on `ctrlRef.current` then mismatched the pre-seeded ref, firing `setLevelN(1)` even though the game was already on L2, which pinged state back and forth and overflowed React's nested-update ceiling. Fix: never pre-seed `lastConsoleLevelRef` from the game side; let the step()-driven observation of the console's actual emitted level be the only writer.
2. LOCK IT (and DISMISS, REPLAY) hit-boxes made Android-tappable. The underlying `<Svg>` was absorbing taps across the full canvas because its default `pointerEvents` lets it hit-test every rect/text. Added `pointerEvents="none"` to the main game `<Svg>` so touches fall through to the dedicated `<Pressable>` overlays sitting above it. Added `backgroundColor: "rgba(0,0,0,0.001)"` to each invisible Pressable so Android's native touch pipeline actually registers the hit, raised their individual zIndex+elevation to 91/96, and added `hitSlop={12}` for a more forgiving tap target.

Space native overlays + perspective rush (Iteration 93c):

1. L2 Coord-lock card rewritten as a native React-Native <View> with real <Pressable> buttons for DISMISS and LOCK IT. The SVG-drawn rect + invisible Pressable hitbox pair was being swallowed by Android's native touch pipeline; replacing with a native card that sits above the pointerEvents="none" Svg means taps now register reliably on all Expo-Go builds.
2. Mission Replay card now uses GameOverCard's own REPLAY + EXIT buttons; the in-SVG mirror card and its invisible REPLAY hit-box were removed. Added `onExit` prop that returns the writer to the Space start screen via `router.replace`.
3. Obstacle depth rush: asteroids / satellites / debris now spawn as tiny specks at horizon (screenNx ≈ 1.6) and swell to full scale as they close on the ship. Both the physics collision loop and the SVG render path share the same perspective mapping (depth = 1 - screenNx, perspY = depth^1.9, scale = 0.12 → 1.3) so the hit-box is always where the sprite looks.
4. Throttle actually accelerates now: base scroll rate bumped from 0.65 to 0.95 world-units/sec and per-level speed ramp from 6% to 10% per level. L12 flies ~2.1× the L1 pace at identical throttle, L8's wreckage choke is noticeably more frantic than L3's open belt.
5. Spawn density ramps 12% per level on top of the per-level spec rates, so difficulty escalates automatically without edits to levels.ts.

Space controls + coord card polish (Iteration 93d):

1. Pitch / Bank / Throttle sliders are now fully continuous — the ±10% centre-snap detent on pitch and bank, and the throttle-floor detent on throttle, were removed. Writers can fine-tune mid-manoeuvre without the thumb springing to a lock. Visual tick markers at centre (pitch/bank) and the current throttle floor are retained so the targets are still readable. The throttle-floor clamp still lives in game logic — step() forces `effectiveThrottle = max(floor, ctrl.throttle)` — so pushing below the floor is harmless, just not sticky.
2. L2 Coord-Lock card scaled up and loud: 400×220 card (was 340×160), 22pt title with ⚠ prefix, pulsing orange/purple border that swaps colour every 0.5 s, 20-elevation shadow with an orange glow for depth, and a darker 55% backdrop so the surrounding game is unmistakably paused-looking.
3. Coord-Lock window extended from 5 s → 15 s — writers reported the card dismissing before they could spot it mid-ascent. L8 fatal if ignored still fires, so the stakes are intact; they just have a real window to react.

MGC side-swap polish (Iteration 93e):

1. Hand-swap gesture simplified — a SINGLE simultaneous double-tap on both bank bars (within 350 ms of each other) now flips the entire console L↔R. The old "two combos within 1.5 s" + Alert "Session/Lock" dialog has been removed; writers can swap back any time with the same gesture, so the lock prompt added nothing but friction.
2. HUD strip now also mirrors on swap: the pause chip and the SCORE/LIVES readout trade sides along with the left/right clusters, so after a swap every control, label and chip is where the writer's dominant thumb expects it. The "CONTROLS INVERTED" flash is retained as confirmation.

MGC control smoothing (Iteration 93f):

1. Pitch slider now springs back to centre on release (`springBack`, `restValue=0`). Writers reported the ship kept pitching after they lifted the thumb because `pitch` persisted at its last value; returning to 0 on release stops the pitching cleanly without having to drag back to centre manually.
2. Universal jitter filter on all sliders: commits whose delta is <1% of the range are now swallowed, so finger-on-glass wobble no longer broadcasts micro-moves into the game. Snap-landing writes always get through (not that any slider still uses snaps). Cache resets at the start of every new gesture so the first touch of a fresh drag always lands.
3. Throttle and bank stay sticky (no spring-back) — throttle is a power setting and bank is how you hold a turn; both are already correctly non-returning.

Bank joystick-style spring-back (Iteration 93g):

1. Bank slider now also springs back to centre on release (matches pitch). Writers can nudge the bank bar to roll into a turn and the ship will return to wings-level the instant the thumb lifts — exactly the joystick action the user asked for.
2. Game physics are unchanged: Space's `bankDrift = c.bank * 0.45` is velocity-based, so bank = 0 on release means lateral drift stops cleanly, and the ship roll LERPs back to zero automatically. Same contract reused across Air / Land / High-Seas / Innards since they all read from `c.bank`.

MGC jitter filter rollback (Iteration 93h):

1. Removed the "<1% delta" jitter filter from MGCSlider commits. It was swallowing legitimate slow drags — writers couldn't bank right because small progressive moves fell under the threshold and the ship never saw the bank value grow. Native touch streams aren't jittery enough to need software filtering; the game loop's LERP on ship position already smooths the output.
2. Spring-back retained on pitch + bank (joystick feel preserved). Throttle stays sticky.

Space bank + pitch authority boost (Iteration 93i):

1. Bank lateral-drift authority raised from 0.45 → 1.4 world-units/sec at max bank. A 0.5-second hold at full bank now travels ~70% of screen width (was ~22%). Writers were reporting being "sitting ducks" because a quick nudge with spring-back on barely moved the ship before the thumb lift sprang the stick back to centre; with the new authority a half-second flick is enough to actually dodge oncoming asteroids.
2. Pitch authority raised from ±0.38 vertical range to ±0.5, LERP rate 4 → 6, bank-rotation LERP 8 → 10 — the whole feel is snappier so short joystick-style nudges register visibly.
3. Spring-back on pitch + bank retained (joystick feel kept); throttle stays sticky.

Space dodge playability (Iteration 93j):

1. Ship-response lag eliminated. Pitch LERP rate 6 → 20 and bank-rotation LERP 10 → 18. Writers now hit ~95% of the target position within 150 ms of flicking the stick, so a joystick-style nudge feels direct instead of chasing a laggy reticle.
2. Hazard sprites capped so none exceeds ~1/3 of the viewport at peak scale. Asteroid-large base sizeMax dropped from 180 → 85, asteroid-small 90 → 46, satellite 105 → 58, debris 68 → 40. On a 390-px tall viewport the biggest rock is now ~110 px at closest approach — easily side-stepped.
3. Every `rock-l` spawn now pairs with a small escort rock in a lane ≥0.4 units away. The writer sees two silhouettes with clear sky between them instead of a single monolithic wall, guaranteeing a navigable gap through the asteroid field.

Space polish wave (Iteration 93k):

1. Ship icon rewritten as a proper SVG rocket — purple fins at base, grey fuselage, orange nose cone, cyan cockpit window, grey belt detail. Replaces the old reticle entirely.
2. Thrust flame trail drawn behind the fuselage. Length + flicker driven by live throttle (3 nested orange/yellow/white polygons), so writers can read their forward rush without peeking at the throttle lever.
3. Damage progression tied to `livesRef.current`:
   - Lives=2 (1st hit): a "chewed-out" dark polygon on the back-left third of the hull + four cyan O₂ bubbles streaming backward on a 1.4-Hz loop.
   - Lives=1 (2nd hit): adds a second dark chewed polygon on the mid-right + five grey smoke puffs on a 1.1-Hz loop.
   - Lives=0 (destroyed): octagonal fireball of orange + yellow circles expanding from the ship, fading over ~0.5 s.
4. Danger ping — the first time any hazard (`rock-l`/`rock-s`/`sat`/`debris`) enters the visible band (screenNx between 0.6 and 1.0), fire a soft `alert` SFX once. `sp.pinged` flag prevents re-trigger.
5. Lock-success flourish — tapping LOCK IT now pulses a big "✓ COORDS LOCKED" neon-green pill in the viewport centre, fires the chime SFX, triggers the mechanic banner, and auto-dismisses after 1.4 s.

Design decision (parked to armaments milestone):
- Impact Debris Burst (spark-cloud on asteroid despawn) is explicitly deferred. It belongs to the later arc where the ship gains armaments — writers will blast / power through fields, and that's the moment hit-flourishes earn their place. Do not suggest this feature or the sibling "warp destruction" effects until the armaments pass has shipped.

Bank-tapper + pause-while-locked (Iteration 93l):

1. BANK slider replaced with a chevron tapper pair (◀ and ▶) on both sides of the console. Each tap pulses `bank` to ±1 for 180 ms, which the game's `bankDrift = c.bank * 1.4` translates into ~25% of screen width per tap. Rapid taps refresh the pulse so holding a direction is one-two-three-four quick taps, matching the writer's "one tap, one move" ask.
2. Side-swap gesture preserved: two taps on the same tapper area within 320 ms still calls `noteBankTap(side)`, so double-tapping one side quickly (then the other) still fires the L↔R flip.
3. Game-loop step now freezes while `coordPromptOpen` is true. Writer gets unlimited time to read the L2 Lock Earth Coordinates card and decide — no asteroids rushing in while the modal is up. Addresses the "I lost the earth lock" complaint: the prompt now stays until the writer taps LOCK IT or DISMISS.

EULA update (Iteration 93m):

1. Replaced `EULA_TEXT`, `EULA_TITLE`, and `EULA_LAST_UPDATED` in `/app/frontend/src/lib/eula.ts` with GCA's Version 1.1.0 document dated November 20, 2026. Content includes:
   - Full 16-section licence agreement (definitions, scope, use restrictions, compliance, maintenance, data collection, IP rights, authorised usage, payment tier table, termination, warranty, liability cap, export, miscellaneous).
   - Explicit SALIHUB Games Carousel breakdown with all 7 games described.
   - Four pricing tiers (Blueprint $9.99, Author $19.99, Studio $29.99, Carpet $39.99) plus Elite Level Unlock and All Seven Games pass pricing.
   - Alberta-governing-law + choice-of-forum, Canadian export clauses, physical mailing address (P.O. Box 42180 RPO Millbourne, Edmonton AB T6K 4C4).
2. EULA_VERSION kept at 1.1.0 as per the new document header. Writers who already accepted v1.1.0 will NOT be re-prompted; bump `EULA_VERSION` (e.g., to `1.1.1`) if any wording change requires re-acceptance.

Publisher V5 pagination (Iteration 93n):

1. Introduced a new editor-paginator module at `/app/frontend/src/lib/editor-paginator/` with:
   - `styles.ts` — all paginator CSS (page break markers, running header strips, per-page footnote blocks, density scopes, width-lock, legend chip).
   - `script.ts` — DOM walker that reads Publisher V5 pills and injects dividers + running headers + footnote blocks.
   - `index.ts` — exposes `buildPaginatorScript`, `PAGINATOR_CSS`, `PAGE_HEIGHT_FOR_SIZE`, `PAGE_WIDTH_FOR_SIZE`.
2. Extended `src/lib/editor-commands.ts` with new command markers: `section` (numbering style + reset + optional title), `header` (running header), `footnote` (superscript with hidden text body), `density` (mid-doc compact/comfortable/roomy).
3. New `PublisherToolsModal` (`src/components/editor/modals/publisher-tools-modal.tsx`) — 4-tab bottom sheet (Section / Header / Footnote / Density) that inserts the corresponding pill at the caret and nudges the paginator so writers see the change live.
4. Entry row added to the More menu: "Publisher tools — Section breaks, running headers, footnotes, mid-doc density".
5. `src/lib/print-renderer.ts` now also honors Publisher pills:
   - `splitByPubSections` splits HTML at each section pill.
   - Each section gets its own named `@page pub-<i>` rule carrying the correct `counter(page, <style>)` and `counter-reset` for restart.
   - Running headers rendered as a `<div class="mee-section-running-header">` at the top of each section.
   - Footnotes gathered sequentially across sections into a per-section `<div class="mee-print-footnotes">` block.
6. `stripDocLegend` updated to strip the new view-only paginator-injected nodes (`.mee-running-header`, `.mee-footnotes`, `data-mee-density-tagged`) and to unwrap density classes from writer blocks before saving.
7. `editor/[id].tsx` lost ~300 lines of inline pagination script + CSS — now imports from the module.

Design intent: writers can mark front-matter / body sections with their own numbering style (`i, ii, iii` → `1, 2, 3`), attach a running header per chapter, drop numbered footnotes inline with the note body rendered on the same page in the editor (and per-section in print), and change density mid-document.

eScribe pill tap-to-edit + live header preview (Iteration 93o):

1. New tap bridge module `/app/frontend/src/lib/editor-paginator/tap-bridge.ts`:
   - `TAP_BRIDGE_SCRIPT` — injected once per editor WebView mount. Installs a capture-phase click handler that watches for taps on `[data-mee-cmd]` pills, stamps `data-mee-edit-request="1"` on the tapped pill and dispatches a synthetic `input` event on the nearest content-editable surface so pell-rich-editor / WebEditor fire their onChange.
   - Also installs a MutationObserver that auto-assigns a stable `data-mee-pill-id` to every pill the moment it hits the DOM, so React can replace specific pills in-place by id.
   - `extractEditRequest(html)` — React-side parser that detects the flag in the next onChange payload, pulls the pill's attributes out of the HTML and returns a typed `EditRequest`.
   - `buildReplacePillScript(pillId, newHtml)` — generates an injectable JS snippet that swaps the pill with new HTML, strips the transient flag, and re-triggers input so the save pipeline picks up the fresh state.
   - `stripEditRequest(html)` — safety net that removes any `data-mee-edit-request` attribute before HTML enters save payloads.
2. `editor/[id].tsx` wiring:
   - Injects `TAP_BRIDGE_SCRIPT` from `editorInitializedCallback` on native; `WebEditor` does the same in its mount effect via `new Function()`.
   - New `editingPill` state; `onEditorChange` extracts the request, opens the modal in edit mode, strips the flag from HTML, and avoids triggering a save on the transient payload.
   - On commit from the modal, if a `pillId` is returned, we inject `buildReplacePillScript(pillId, html)` to swap the pill DOM in-place; otherwise we fall back to the usual `insertHtmlAtCaret`.
   - `stripDocLegend` also removes `data-mee-edit-request` just in case.
3. `PublisherToolsModal` extended:
   - New `editingPill` and `currentHtml` props.
   - Title row now carries a compact "Editing pill" badge and swaps subtitle copy + CTA ("Save changes" + check icon) when editing.
   - Non-matching tabs are visually dimmed and non-tappable in edit mode so writers edit the exact pill they tapped.
   - Section tab now shows a left-accent preview strip — "Running header" — that reflects (a) the entered title, or (b) the chapter autofill from `autofillPreview(currentHtml, pillId)` when the title is blank. Hint underneath reads "from next heading · edit title to override".
4. Print renderer mirror: `autofillHeadingTitle(html)` ensures PDF / HTML exports resolve the running header the same way the editor does, so print output matches what writers see.

Jump list · Footnote preview · Long-press delete · Lives pulse (Iteration 93p):

1. New `SectionJumpList` component (`src/components/editor/section-jump-list.tsx`):
   - Horizontal chip rail rendered right under the editor title strip. Each chip shows the section index, title (or chapter autofill), and the numbering style label (e.g. "i,ii,iii").
   - Companion `buildScrollToPillScript(pillId)` injects JS into the WebView that calls `scrollIntoView` and flashes a brand-coloured glow on the target pill for ~1.2s so writers can see where they landed.
   - `extractSectionList(html)` parses the section pills + applies the same autofill rule as the paginator (next heading in scope).
   - Editor maintains `htmlSnapshot` state that only updates when section count / titles change, keeping typing cheap.

2. New `FootnotePreviewPopover` (`src/components/editor/footnote-preview-popover.tsx`):
   - Lightweight centered popover opened when a writer taps a footnote superscript. Shows [fn] chip, body text with brand-accent left border, and two actions: Edit note (opens full eScribe modal pre-filled) and Delete (removes the sup inline via injectJavascript).

3. Tap bridge expanded (`src/lib/editor-paginator/tap-bridge.ts`):
   - Short tap on a footnote pill now stamps `data-mee-fn-preview="1"` (not `data-mee-edit-request`) so the editor opens the lightweight popover instead of the full modal. All other pill types still go through edit mode.
   - `extractFootnotePreview(html)` returns pill id + note text + sequence number.
   - Pointer-level long-press: holding any pill for ~420ms flashes a red ring around it, and continuing to hold ~160ms longer removes the pill entirely with a quick fade. Pointer movement > 6px cancels the hold so scrolling doesn't accidentally destroy a pill.

4. Space mini-game Lives Pulse (`src/games/mgc/console.tsx`):
   - `livesPulseAnim` Animated.Value watches `hud.lives`; when the value DECREASES, animates from 1→0 over 1000ms (ease-out quad). Initial mount / resets don't fire.
   - Both left and right HUD readouts now render LIVES via `Animated.Text` interpolating colour between the muted theme muted and vivid red (#EF4444), with a 1.0→1.18 scale bump so the counter visibly thumps on every hit.
   - Benefits every mini-game (space, land, air, high-seas, bonus, innards, underwater) that drives `mgc.setHud({ lives })`; no per-game plumbing required.

Home hero tier palette · Doc outline · Running-header chip (Iteration 93q):

1. Home hero block (`app/(tabs)/index.tsx`) now repaints in the effective tier's palette. Pulls from `TIER_PALETTES[ent.effectiveTier]` and applies `brandTertiary` as the hero background, a `brandPrimary` left-accent bar, a tier badge pill at the top (`V1.00 · BLUEPRINT`), and tier-coloured Versions / Cover pills. Every tier (Blueprint/orange, Author/chocolate, Studio/navy, Carpet/burgundy) gets its own hue.

2. New `DocOutlinePanel` (`src/components/editor/doc-outline-panel.tsx`): right-anchored slide-in Modal that lists every eScribe section plus every H1/H2 inside it. Sections use the autofill title; headings outside any section fall under a synthetic "Document" bucket. Each entry jumps the WebView via `buildScrollToEntryScript` — pills jump by `data-mee-pill-id`, headings jump by nth-of-tag — with a 1.2s brand-coloured glow on the target. Bound to the editor's existing `htmlSnapshot` so it reflects doc state without extra plumbing.

3. Outline entry point: `SectionJumpList` grew an "Outline" chip at the end of the strip; the strip now also renders when the doc has headings only (no sections) so a heading-only writer can still open the panel. The strip's visibility logic no longer requires sections.

4. Running-header override chip verified. The chip now appears correctly thanks to pre-generated `data-mee-pill-id` attributes on every pill (section, header, footnote, density). Previously the MutationObserver stamped ids after insertion, so `findActiveHeader` returned null on the first `htmlSnapshot` refresh and the chip never rendered. `renderSectionMarker`, `renderHeaderMarker`, `renderDensityMarker`, `renderFootnoteMarker` now call a shared `genPillId()` at render time.

5. `onEditorChange` snapshot invalidation extended to also refresh when header pill counts or `data-mee-text` values change (previously only section counts / titles triggered a refresh). This lets the override chip appear and vanish as writers add / clear header pills via the eScribe modal.

6. "New chapter" quick button verified: taps drop a `<p>{sectionPill}</p><h1>Chapter N</h1><p><br></p>`. H1 count N is derived from the existing doc's H1 count + 1 so numbering stays predictable. Section numbering style is inherited from the latest section pill (decimal / roman / alpha).

Outline drag-reorder · Collapse-expand (Iteration 93r):

1. Installed `react-native-draggable-flatlist@4.0.3` for the outline's drag-and-reorder affordance; it leverages the existing `react-native-reanimated` and `react-native-gesture-handler` already in the stack.

2. `DocOutlinePanel` (`src/components/editor/doc-outline-panel.tsx`) rewritten:
   - Sections rendered inside a `DraggableFlatList` with `GestureHandlerRootView` as the root so long-press pans propagate inside the Modal.
   - Each row has three UI zones: caret button (collapse/expand), the clickable section body (jump + heading-count badge), and a drag handle (≡ icon) on the right. The handle fires `drag` on `onLongPress` with a 120ms delay.
   - Pre-section "Document" bucket (orphan H1/H2 above the first section) is pinned at the top in a separate ScrollView — it can collapse like any other group but never participates in the drag order.
   - `activeDragging` style applies an elevated card shadow and faint tint when a row is actively being dragged so writers see the pickup.
   - `collapsed: Set<string>` keyed by DraggableFlatList key tracks per-section open/closed state; the caret chevron flips chevron-right ↔ chevron-down.
   - Meta line adds `· Long-press ≡ to drag` when more than one section exists.

3. `buildReorderSectionsScript(newOrder)` — injectable JS that walks `document.body.children`, groups them into section-content buckets (a group spans from the block carrying a section pill up to just before the next one), then re-appends them in `newOrder`. The pre-section group always stays at position zero. Any omitted section id falls through to the tail so edge-case desyncs never drop content. After mutation, a bubbling `input` event wakes the editor's onChange so React picks up the new HTML.

4. Cross-platform injection unified via `injectEditorScript(script)`:
   - Native: `editorRef.current.injectJavascript(script)` (pell-rich-editor RichEditor)
   - Web: `webEditorRef.current.runScript(script)` (our custom WebEditor contentEditable wrapper)
   - All eScribe / paginator / tap-bridge consumers now go through this helper; the web editor exposes `runScript`, not `injectJavascript`, so the previous `injectJavascript?.()` calls were silently no-oping on web. This single helper restores pill scrolling, outline jumps, pill delete, pill replace and section reorder on the web preview.

5. Snapshot pipeline now invalidates on heading inserts too (not just section/header pills), ensuring the outline re-renders when writers add or rename H1/H2 blocks — the panel's hierarchy tracks live edits.

Outline sticky header · Inline rename · Collapse all (Iteration 93s):

1. Sticky header: The Outline title, meta line, Collapse/Expand all button and close ✕ live OUTSIDE the DraggableFlatList's scrollable area. On long docs the writer keeps the "Outline · N sections · M headings · Long-press ≡ to drag · Double-tap a title to rename" meta visible as they scroll through hundreds of entries.

2. Collapse all / Expand all:
   - New pill button next to the panel close icon — label swaps between "Collapse all" / "Expand all" based on `allCollapsed` derived from the live `collapsed` Set.
   - Icon flips `chevrons-up` ↔ `chevrons-down`.
   - Toggle fills (or clears) `collapsed` with every section key that has children; sections with zero headings never pollute the set.

3. Inline section rename:
   - Double-tap a section row (two taps within 350ms on the same key) opens an inline `<TextInput>` in place of the section title. The heading-count badge is replaced with ✓ (save) + ✕ (cancel) icons.
   - Commit via Return key, blur, or tapping ✓ fires `onRenameSection(pillId, newTitle)` — Trim first; empty string clears the title so chapter autofill picks a new running header.
   - A `pendingJumpRef` debounces the first tap by 320ms so a quick second tap can cancel the jump; writers can still single-tap to jump.
   - Editor-side: new `buildRenameSectionScript(pillId, newTitle)` mutates the pill's `data-mee-title` (or removes it when blank) and rebuilds the visible label from the pill's numbering + reset state, then fires a bubbling input event so pell/pell-web pick up the change.

Active-tier override · Dev reset (Iteration 93t):

1. Root fix for the long-standing "Carpet is permanently selected no matter which version I say to continue with" complaint — the mock IAP in preview/web is write-once-upgrade-only, so once a tier was "bought" the whole UI (Home hero, Start chip, Versions pill, Preview Gallery) read the highest-paid tier forever.

2. New preview-only "active tier override":
   - `iap.mock.ts` persists `iap.active_tier_override` alongside the paid tier. `iap.ts` exposes `getActiveTierOverride()` / `setActiveTierOverride(tier | null)` passthroughs.
   - `useEntitlements()` now resolves `effectiveTier` as `override && tierRank(override) <= tierRank(highestOwned) ? override : highestOwned`. Clamp guarantees an override can never unlock features the writer hasn't paid for. Exposes `activeOverride`, `highestOwned`, and `setActiveTier(tier | null)` — passing `null` or the highest-owned value clears the override automatically.
   - `useLicense()` (which backs /start's "Owned" chip and version label) mirrors the same clamping so first-launch copy reflects the preview.

3. Versions screen (`/app/frontend/app/versions.tsx`):
   - Default selection is now `ent.effectiveTier` (not raw paid tier), so a writer previewing as Studio sees Studio pre-selected on reopen.
   - `proceed()` always calls `ent.setActiveTier(selected)` — whether the tier was already owned ("Continue with X" sets the override) or freshly purchased (purchase clears any stale override so the UI jumps to the new tier).
   - Preview palette chip in the intro block falls back to `ent.effectiveTier` instead of `ent.tier`.

4. Settings screen (`/app/frontend/app/(tabs)/settings.tsx`):
   - "Previewing as X — Tap to return to Y" row appears under Restore Purchases whenever `activeOverride !== highestOwned`. One-tap clears the override with a short Alert confirmation.
   - "Reset tier (dev only)" row (gated by `__DEV__`) calls `iap._devReset()` with a confirm dialog, wiping paid tier + trial + override so QA can replay the paywall demo from Blueprint.

5. Home tab (`/app/frontend/app/(tabs)/index.tsx`):
   - Versions pill label now reads `TIER_INFO[ent.effectiveTier].name` so it tracks the preview ("Versions · Blueprint") instead of being stuck on the paid tier.

6. Verified end-to-end in web preview with paid tier forced to Carpet:
   - Setting override to Blueprint → Home hero repaints to the Blueprint palette, Versions pill says "Versions · Blueprint", /start chip says "BLUEPRINT · OWNED · v1.00".
   - Flipping override to Studio → Settings shows "Previewing as Studio", /start chip updates to "STUDIO · OWNED · v3.00".
   - Reset tier button wipes storage and drops the writer back to Blueprint.

Editor file refactor · toolbars + hooks extraction (Iteration 93u):

1. Carved `app/editor/[id].tsx` (2638 lines → 2355 lines, -283) into six focused single-purpose modules so the editor screen is easier to navigate and test, without touching render output or state semantics.

2. New modules:
   - `src/lib/editor-save-sanitizer.ts` — pure `undoTableSplits` + `stripDocLegend` save-time HTML cleanup. No React, unit-testable in isolation. Call it from any future export pipeline the same way.
   - `src/components/editor/hooks/use-pinch-zoom.ts` — wraps the Reanimated shared values + `Gesture.Pinch()` config; returns `{ pageScale, paperAnimatedStyle, pinchGesture, resetZoom }`. Keeps `runOnJS`, `useSharedValue`, `withTiming` out of the screen file.
   - `src/components/editor/hooks/use-heading-markers.ts` — web-only contentEditable scanner that returns `[0..1]` fractions of every H1/H2/H3 for the chunky-scrollbar notches. Noop on native.
   - `src/components/editor/hooks/use-save-status-label.ts` — owns the 5s re-render timer AND the "Saved · Xs ago" i18n formatting. Also exports a pure `describeTitleValidation(title)` helper so the warn row no longer needs the regex inline.
   - `src/components/editor/toolbars/editor-top-bar.tsx` — sticky back / title input / theme / file-ops bar. `memo()`-wrapped so unrelated state changes don't re-render it.
   - `src/components/editor/toolbars/editor-sub-bar.tsx` — row of utility pills (font, eScribe, Chapter, active running-header chip, rotation, numbering), word-count meta, saved indicator and the title validation warn row. All state injected via props.

3. Editor screen clean-ups:
   - Removed six imports that are now encapsulated inside the hooks (`useSharedValue`, `withTiming`, `runOnJS`, `useAnimatedStyle` from reanimated; `Gesture` from gesture-handler).
   - `useSaveStatusLabel` MUST sit before the loading early-return so React hook-order stays consistent across renders (regression fixed on first mount).
   - `findMatchCount` memo dep swapped from the retired `now` state to the existing `htmlSnapshot` — the find-replace counter now ticks when the HTML actually changes, not every 5s.
   - Replaced the two biggest JSX blocks (top bar + sub bar, 101 lines combined) with one-line component calls, which makes the render tree readable top-to-bottom.

4. Verified end-to-end in the web preview: opening a saved document ("Meeting Minutes") renders the top bar, sub bar, section jump strip, outline pill, running-header override chip, saved indicator ("Saved · just now") and the eScribe + Chapter + font pills. No hook-order warnings, no hooks-rendered-mismatch crash.

## Backlog · v5 (Extant) tier — multi-device manuscript casting

Parked for the v5 release ("Extant · $59.99") — not for v1-v4.

User concept: cross between screen-casting software and a dockstation
multi-screen setup. The writer works primarily on one device (tablet)
and can cast sections or pages to other devices (two bluetoothed
smartphones) and drag content back and forth while continuing to work
on the main device.

Technical answer parked for future reference:
- Bluetooth is NOT the right transport — bandwidth too low for live
  render + edit traffic. Wi-Fi (local peer-to-peer or cloud-mediated)
  is the industry path.
- eScribe must be installed on every participating device; no
  "receiver-less" casting primitive exists on iOS/Android.
- Three-phase roadmap when v5 lands:
  A. Account sync so the same writer can open the same manuscript on
     multiple of their own devices with auto-sync (foundation).
  B. "Send to my other device" via short link / QR code, opening the
     page in a web view (quick win, lighter touch).
  C. Live multi-device editing with drag-and-drop handoff between
     devices on the same account — needs a CRDT sync layer (Yjs /
     Automerge) and device-discovery UX.
