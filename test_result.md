#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

# THIS SECTION CONTAINS CRITICAL TESTING INSTRUCTIONS FOR BOTH AGENTS
# BOTH MAIN_AGENT AND TESTING_AGENT MUST PRESERVE THIS ENTIRE BLOCK

# Communication Protocol:
# If the `testing_agent` is available, main agent should delegate all testing tasks to it.
#
# You have access to a file called `test_result.md`. This file contains the complete testing state
# and history, and is the primary means of communication between main and the testing agent.
#
# Main and testing agents must follow this exact format to maintain testing data. 
# The testing data must be entered in yaml format Below is the data structure:
# 
## user_problem_statement: {problem_statement}
## backend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.py"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## frontend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.js"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## metadata:
##   created_by: "main_agent"
##   version: "1.0"
##   test_sequence: 0
##   run_ui: false
##
## test_plan:
##   current_focus:
##     - "Task name 1"
##     - "Task name 2"
##   stuck_tasks:
##     - "Task name with persistent issues"
##   test_all: false
##   test_priority: "high_first"  # or "sequential" or "stuck_first"
##
## agent_communication:
##     -agent: "main"  # or "testing" or "user"
##     -message: "Communication message between agents"

# Protocol Guidelines for Main agent
#
# 1. Update Test Result File Before Testing:
#    - Main agent must always update the `test_result.md` file before calling the testing agent
#    - Add implementation details to the status_history
#    - Set `needs_retesting` to true for tasks that need testing
#    - Update the `test_plan` section to guide testing priorities
#    - Add a message to `agent_communication` explaining what you've done
#
# 2. Incorporate User Feedback:
#    - When a user provides feedback that something is or isn't working, add this information to the relevant task's status_history
#    - Update the working status based on user feedback
#    - If a user reports an issue with a task that was marked as working, increment the stuck_count
#    - Whenever user reports issue in the app, if we have testing agent and task_result.md file so find the appropriate task for that and append in status_history of that task to contain the user concern and problem as well 
#
# 3. Track Stuck Tasks:
#    - Monitor which tasks have high stuck_count values or where you are fixing same issue again and again, analyze that when you read task_result.md
#    - For persistent issues, use websearch tool to find solutions
#    - Pay special attention to tasks in the stuck_tasks list
#    - When you fix an issue with a stuck task, don't reset the stuck_count until the testing agent confirms it's working
#
# 4. Provide Context to Testing Agent:
#    - When calling the testing agent, provide clear instructions about:
#      - Which tasks need testing (reference the test_plan)
#      - Any authentication details or configuration needed
#      - Specific test scenarios to focus on
#      - Any known issues or edge cases to verify
#
# 5. Call the testing agent with specific instructions referring to test_result.md
#
# IMPORTANT: Main agent must ALWAYS update test_result.md BEFORE calling the testing agent, as it relies on this file to understand what to test next.

#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================



#====================================================================================================
# Testing Data - Main Agent and testing sub agent both should log testing data below this section
#====================================================================================================

user_problem_statement: |
  Build a mobile app that answers: "Are all document/word-processing fonts protected by intellectual
  property, or are some open-source / free to use?" Concretely: a document/word-processor mobile app
  that only ships with free fonts (curated + Google Fonts live), filter by license, and includes the
  non-proprietary word-processing features common to Word / Corel etc. so files can be freely
  circulated without ads AND opened by mainstream apps with no intermediary.

backend:
  - task: "Documents CRUD"
    implemented: true
    working: true
    file: "/app/backend/server.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "GET/POST/PUT/DELETE /api/documents with soft-delete verified via curl. Uses UUID ids and datetime.now(timezone.utc)."
  - task: "Fonts catalog & license filter"
    implemented: true
    working: true
    file: "/app/backend/server.py, /app/backend/fonts_data.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "29 curated open-source fonts (OFL/APACHE/UBUNTU + license details). Verified /api/fonts, /api/fonts?license=UBUNTU, /api/fonts/licenses."

frontend:
  - task: "Space game — Mission Replay Summary (recap card)"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/space/space-canvas.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            On every mission end (oxygen depletion, hull breach, event horizon crossing, coord-fault at L8), the
            Space game now builds and renders a full Mission Replay card. The card is rendered inside the
            existing `gameOver` overlay in `app/frontend/src/games/space/space-canvas.tsx` and includes:
              1. Per-level score table (level number + name + score + flags such as O₂× or ♥-N) in a scrollable list.
              2. Best Moments list (TOP LEVEL, CREATURES SHAKEN, INK COLLECTED, EVENT HORIZON closeness,
                 GRAVITY BONUS) — up to 4 adaptive rows derived from statsRef + bhClosestXRef + l9BonusRef.
              3. NEW HIGH badge rendered inline with the final score when this run's score beats the stored
                 local best. Uses `recordRun` from `highscores.ts` (AsyncStorage) and resolves the leaderboard
                 slot asynchronously; the card stays responsive even if storage is slow.
              4. "Ranked #N locally · best X" line for sub-personal-best runs.
            Per-level stats (score, ink collected, lives lost, O₂ incidents, creatures shaken) are updated
            every tick in `step()` and a `rollingStat.score` line keeps the active level fresh so if the run
            ends mid-level the recap still shows accurate numbers.
            UI accessible via testID `space-replay` on the Replay button; recap renders in #1A0944 card with
            purple border, FDE68A accent on score, and FACC15 pill for NEW HIGH.
  - task: "Space game — Local high scores (AsyncStorage)"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/space/highscores.ts"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            Offline AsyncStorage leaderboard at key `mee.space.scores.v1`. `recordRun` is now called on every
            mission end and returns `{ slot, isNewRecord, previousBest }` which the recap card consumes.
            Also surfaced on the Space start screen (`app/salihub/[slug]/index.tsx`) as the local high score
            board.
  - task: "RN 0.88 — useNativeDriver on web cleanup"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/components/boot-splash.tsx, /app/frontend/src/components/toast.tsx, /app/frontend/src/components/app-header.tsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            Removed the recurring "Animated: `useNativeDriver` is not supported because the native animated
            module is missing" warning on web by switching every `useNativeDriver: true` to
            `useNativeDriver: Platform.OS !== "web"` in boot-splash, toast, and app-header. Native builds
            still use the native driver; web falls back to JS without logging.

frontend_prev:
  - task: "Tab navigation (Documents, Fonts, Settings)"
    implemented: true
    working: true
    file: "/app/frontend/app/(tabs)/_layout.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "Screenshot verified — 3 tabs render on web preview, matches editorial minimal design."
  - task: "Documents Library screen"
    implemented: true
    working: true
    file: "/app/frontend/app/(tabs)/index.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "Empty state, create FAB, list rendering, long-press delete confirmed via screenshot."
  - task: "Font Library with license filter"
    implemented: true
    working: true
    file: "/app/frontend/app/(tabs)/fonts.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "License chip row (All/OFL/Apache/Ubuntu/MIT/Public), font list with license badges, name previewed in the actual font via expo-font remote loading."
  - task: "Rich Text Editor & export"
    implemented: true
    working: true
    file: "/app/frontend/app/editor/[id].tsx, /app/frontend/src/lib/exporters.ts"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "WebView-based editor (react-native-pell-rich-editor), title bar, font pill, autosave, formatting toolbar; export menu produces .pdf/.html/.rtf/.txt via expo-print and offline converters. WebView is native-only so web preview shows a note; toolbar & modals verified via screenshot."
  - task: "Settings screen"
    implemented: true
    working: true
    file: "/app/frontend/app/(tabs)/settings.tsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: true
    status_history:
        - working: true
          agent: "main"
          comment: "Persistent default font, size, PDF page size via @/src/utils/storage. Verified screenshot."

metadata:
  created_by: "main_agent"
  version: "1.0"
  test_sequence: 0
  run_ui: true

test_plan:
  current_focus:
    - "High Seas — L10 Blind Water (sonar blind + proximity arc + silent-overtake bonus + blind-spot radio calls)"
    - "High Seas — L11 The Grudge (3-lap duel, grudge rival mirrors contact history, hull damage cracks)"
    - "High Seas — L12 The Long Way Back (fuel drain as clock, 4 branching endings via coord-lock × damage)"
    - "High Seas — Rival radio callouts (Ming/Singh/King overtake + passed lines)"
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

frontend_high_seas_elite:
  - task: "High Seas — L10 Blind Water (no mirrors + stereo sonar + blind-spot radio calls + silent-overtake bonus)"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/high-seas/high-seas-canvas.tsx, /app/frontend/src/games/high-seas/cockpit-view.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            L10 "Blind Water" drops mirrors from cockpit (sonarBlind prop → cockpit-view
            renders the proximity arc instead), fires periodic blind-spot radio calls from
            sonar rivals, and awards a silent-overtake bonus when the player passes a rival
            with throttle < 0.6. To validate, long-press the testID `hs-debug-next` button
            nine times from L1 to reach L10, then confirm: (1) cockpit has no mirrors +
            proximity arc visible; (2) radio banner fires with Ming/Singh/King names and
            blind-spot copy; (3) passing a rival at low throttle fires a "SILENT · +N" bonus.
  - task: "High Seas — L11 The Grudge (3-lap duel, telemetry-mirroring rival, hull damage, cockpit cracks)"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/high-seas/high-seas-canvas.tsx, /app/frontend/src/games/high-seas/cockpit-view.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            L11 "The Grudge" spawns a single persistent rival that mirrors the player's
            contact history (throttle aggression on straights, preferred overtake side,
            late-braking into buoys). Each hit from the Grudge adds 0.25 to hullDamageRef
            (capped at 1) which drives: (a) top-speed penalty up to -35% at full damage,
            (b) cockpit windshield cracks (hullDamage prop on CockpitView). Entry fires one
            "Been waiting for this one." grudge-callout radio banner. 3-lap race (endLap=26
            on L11 spec). Reach via `hs-debug-next` long-press ×10 from L1.
  - task: "High Seas — L12 The Long Way Back (fuel clock + 4 branching endings via L2 coord-lock × L11 damage)"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/high-seas/high-seas-canvas.tsx, /app/frontend/src/games/high-seas/fuel-gauge.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            L12 "The Long Way Back" renders a FuelGauge overlay (testID contents inside
            fuel-gauge.tsx). Fuel drains with throttle (base 0.012/s at idle, up to 0.033/s
            at full throttle); coord-lock = 0.85× drain multiplier. When fuel hits 0, speed
            cap drops to 0.08 (drift to dock). Final-lap chequered-flag branches the ending
            copy on (coordLocked, hullDamage >= 0.4, fuelDrained) into 4 variants plus a
            fuelBonus = fuel% × {60/30/25/10}. Reach via `hs-debug-next` long-press ×11 from
            L1 and confirm: (1) FuelGauge visible; (2) fuel decays while throttled;
            (3) game-over card shows a branch-specific "Long Way Back" title with +fuelBonus.
  - task: "High Seas — Rival radio callouts (Ming/Singh/King on overtake + passed)"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/high-seas/high-seas-canvas.tsx, /app/frontend/src/games/high-seas/radio-banner.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            Rival radio phrasebook maps three sonar rivals (Ming, Singh, King) × three
            situations (overtake, passed, grudge, grudge-lost, blindSpot) to short radio
            lines. RadioBanner overlay renders bottom-left for ~3s, auto-dismiss via ts()
            + expiresAt. Validate during any level with a sonar contact pass that the
            banner shows the rival name + line + colour tag.
  - task: "High Seas — Debug-next long-press helper"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/high-seas/high-seas-canvas.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            Added `testID="hs-debug-next"` Pressable (top-left, cyan DBG pill). 600ms
            long-press jumps one level, bumping lapRef to the previous level's endLap so
            lap-indexed scripts for the new level are reachable. Hidden on game-over or L12.

frontend_high_seas:
  - task: "High Seas — Rules card + Coord-lock overlays (Modal)"
    implemented: true
    working: true
    file: "/app/frontend/src/games/high-seas/rules-card.tsx, /app/frontend/src/games/high-seas/coord-lock-prompt.tsx, /app/frontend/src/games/high-seas/high-seas-canvas.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        - working: true
          agent: "main"
          comment: |
            Verified via screenshot_tool at /salihub/high-seas/play (844x390):
            CAST OFF (throttle brief) → START THE RACE (rules card) both
            render as native Modals and dismiss cleanly. The race canvas
            runs after both are dismissed. hs-rules-ok testID is clickable.
  - task: "High Seas — Realistic sea (swells + foam + depth gradient + wake trail)"
    implemented: true
    working: true
    file: "/app/frontend/src/games/high-seas/cockpit-view.tsx, /app/frontend/src/games/high-seas/high-seas-canvas.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        - working: true
          agent: "main"
          comment: |
            Replaced the three static whitecap ellipses + flat teal strip with:
             - Multi-stop water gradient (0E7490 → 115E6F → 0C3B4A) + sun sheen on top.
             - 5 animated sine-wave swell paths with amplitude that grows closer to camera and phase driven by the parent scrollRef.
             - 14 drifting foam flecks with per-fleck wobble + depth-scaled size.
             - Distant whitecaps gently bob on their own phase.
             - Wake trail: rolling buffer of up to ~24 foam puffs behind the player boat that age out over 1.1s, sampled every ~55ms while moving. Rendered in the under-dash canvas layer.
            Screenshots at L1 idle vs moving show visible phase-shifted swells + foam between frames, confirming the animation ticks with scroll.

frontend_innards_l10:
  - task: "Innards game — Telemetry Recorder (AsyncStorage persistence across deaths)"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/innards/telemetry.ts, /app/frontend/src/games/innards/innards-canvas.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            New telemetry.ts persists a ring of up to 5 runs under AsyncStorage key
            `mee.innards.telemetry.v1`. Innards-canvas calls createRecorder() per run and
            captures hazards (waterSurge, beaconMissed/beaconDropped, acidSplash,
            hullBreach, flushCarried, wallStuck/wallBreached, crestHot/crestCool,
            siegeFail, wormWin), stomach samples, and the final snapshot. L10 reads
            the last run to drive Path A/B.
  - task: "Innards L2 — beacon no longer fatal (telemetry logged)"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/innards/innards-canvas.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: "Missed beacon window writes beaconMissed telemetry (surfaces harsher at L12 later), not a run-ender."
  - task: "Innards L3 — Sample Pods objective"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/innards/innards-canvas.tsx, /app/frontend/src/games/innards/stomach-scene.tsx, /app/frontend/src/games/innards/levels.ts"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: "Two sample pods drift by on L3; writer taps to collect (mucosa/chyme/bacteria). Score bonus + telemetry sample list for L10."
  - task: "Innards L4-L7 — anatomical naming/flow progression"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/innards/levels.ts"
    stuck_count: 0
    priority: "medium"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: "L4 Acid Breach (stomach), L5 Pyloric Ledge (duodenum), L6 Small Intestine (flush), L7 Villi Boundary (wall) — consistent anatomy."
  - task: "Innards L10 — The Colony (Path A Foresight + Path B Forensic)"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/innards/colony-scene.tsx, /app/frontend/src/games/innards/colony-puzzle-overlay.tsx, /app/frontend/src/games/innards/scene-router.tsx, /app/frontend/src/games/innards/innards-canvas.tsx, /app/frontend/app/salihub/[slug]/play.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            L10 auto-selects Path A (Foresight run) after L9b worm rescue, or Path B
            (Forensic replay puzzle) after L9a siege. Both branches read the last
            telemetry run to drive hazard markers (A) or multiple-choice replay cards
            (B). maxLevel bumped to 10 for Innards in play.tsx.

frontend_land_pass_d:
  - task: "Land game — Level 12 'The Championship'"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/land/land-canvas.tsx, /app/frontend/src/games/land/championship.ts, /app/frontend/src/games/land/pit-stop-modal.tsx, /app/frontend/src/games/land/standings-overlay.tsx, /app/frontend/src/games/land/levels.ts"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            Pass D of the Land Elite tier. Adds Level 12 "The Championship" — an 8-lap finale with:
             * Session-only in-memory points table carried across L10 Blind + L11 Grudge + L12.
             * F1-style scoring (25/18/15/12/10/8/6/4/2/1 for P1..P10).
             * Live top-right standings overlay (championship.ts + standings-overlay.tsx) — shows player + 3 named rivals (#7 VERSTRA, #4 HAMLIN, #11 PÉREZ) with current P-position + total points.
             * Pit stop with four tires — Soft (red, fastest, wears after lap 3) / Medium (yellow, balanced, wears after lap 5) / Hard (white, slow but never wears) / Wet (blue, only good in rain). Each has distinct dryMul / wetMul / grip / wear curve.
             * Weather rolls at L12 entry: 60% dry / 40% wet. Wet track shows a blue wash + "RAIN · wet track declared" warning; dry shows "CLEAR · dry track". Wet tire is preselected if rainy.
             * Pit lane indicator — orange dashed strip on the LEFT of the track visible during PIT_WINDOW_OPEN..PIT_WINDOW_CLOSE (laps 2-5). Steering carX < 0.14 during window opens the pit modal and freezes the entire game loop (tickGame early-return) until the player picks a tire or stays out. One pit stop per race.
             * Grip model: tire grip influences steering sensitivity via steerGripRef (1.1 soft dry ... 0.72 hard wet). Softer = more responsive.
             * Final result: L12 chequered flag reads "Chequered flag. CHAMPION · Pn · +X pts · Total." (if player wins the title) or ".. [rival] takes the title." (if not).

            Files:
             - championship.ts (NEW): TireSpec, initChampionship, recordRace, standings, tireSpeedMul, tireGrip, F1_POINTS + helpers.
             - pit-stop-modal.tsx (NEW): 4-tire grid modal with recommended + current badges, cancel button.
             - standings-overlay.tsx (NEW): top-right live standings widget. Rendered only when levelRef === 12 and not game-over.
             - levels.ts: added L12 spec (startsNewRace, endLap=8, dark palette), extended segmentFinalLap(12)=8 and isSegmentFinal(12)=true.
             - land-canvas.tsx: added championship state refs + reset, L12 entry flow in advanceLevel (records L10+L11 positions based on lives & damage, rolls weather, sets initial tire), case 12 in runLevelLogic (pit entry detection, tire speed cap, grip into steer, rival progress, live position recompute), chequered-flag handler branch records L12 result, UI renders StandingsOverlay + PitStopModal + pit-lane strip + wet wash. ENTER CHAMPIONSHIP CTA added to L11 debrief.

            Alongside L12, fixed four MEDIUM issues reported by iteration_65 for L11:
              1. Damage tier thresholds 0.25 / 0.5 / 0.8 (was 0.3 / 0.6 / 1.0) so the FIRST Grudge hit (+0.28) shows cracks and the SECOND hit (+0.5) starts smoke.
              2. Smoke now renders at tier >= 2 (was tier 3 which = DNF frame, hidden behind game-over card).
              3. Grudge dive geometry tightened: dive targetX offset reduced 0.18 -> 0.07 and dive depth lifted 0.82 -> 0.74, so dives land hits instead of grazing past at ~80px lateral + ~47px vertical.
              4. Lap chip + HUD on L11 now reads "L11 · GRUDGE · n/3" (was "0/21"). Chequered flag on L11 reads "Chequered flag. Grudge broken." (was generic).

            NEEDS TESTING (L12 primary):
              1. Reach L12 via long-pressing land-debug-next 11 times (or L10 → ENTER GRUDGE → finish L11 → ENTER CHAMPIONSHIP).
              2. Confirm header reads "LEVEL 12 / 12", lap chip reads "L12 · THE CHAMPIONSHIP · 0/8", dark palette (#0B1120 → #1E293B).
              3. Confirm Championship standings overlay (top-right) renders with 4 rows (YOU + 3 rivals) with points.
              4. Confirm a "RAIN · wet track declared" or "CLEAR · dry track" warning fires on entry; wet shows a blue wash on the track.
              5. On lap 2+ confirm the orange dashed PIT lane strip appears on the LEFT of the track with a "PIT" label.
              6. Steer carX < 0.14 during pit window (laps 2-5) → PIT STOP MODAL opens (testID `land-pit-stop-modal`), game freezes, 4 tire buttons visible (testIDs `land-pit-tire-soft/medium/hard/wet`). The modal shows "Track conditions: DRY" or "WET". The correct tire has a RECOMMENDED green badge (WET if raining, MEDIUM if dry).
              7. Pick a tire → modal closes, game resumes, warning reads "PIT · fitted SOFT tires" (or chosen kind), modal does NOT reopen.
              8. "STAY OUT" button (testID `land-pit-stay-out`) → modal closes without changing tire, does not reopen.
              9. Final lap chequered flag → reason reads "Chequered flag. CHAMPION · Pn · +X pts · Y total." (if player wins) or ".. [name] takes the title." (if not). L12 position recorded; standings overlay no longer shown.
             10. REMATCH from L12 debrief → clean reset to L1 with championship points zeroed, tire back to MEDIUM.

            L11 RE-TEST (post-fix):
              A. Hit the Grudge once → damage HUD advances from tier 0 to tier 1 (visible cracks).
              B. Hit the Grudge twice → damage reaches tier 2 → smoke plume visible in cockpit view.
              C. L11 lap chip reads "0/3" (not 0/21). Chequered flag on L11 reads "Chequered flag. Grudge broken."
              D. Grudge dive actually lands hits — test with no manual steering: the Grudge should land 2-3 hits over the 3-lap race (was 0-1 before).

frontend_land_pass_c:
  - task: "Land game — Level 11 'The Grudge'"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/land/land-canvas.tsx, /app/frontend/src/games/land/overtakes.ts, /app/frontend/src/games/land/cockpit-view.tsx, /app/frontend/src/games/land/levels.ts, /app/frontend/src/games/land/game-over-card.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            Pass C of the Land Elite tier. Adds Level 11 "The Grudge" — a 3-lap duel against a persistent, named rival that mimics the player's last 5 overtakes (via /app/frontend/src/games/land/overtakes.ts FIFO memory, capacity 5). Grudge AI picks a tactic (LEFT_DIVE / RIGHT_DIVE / TAIL_RAM / RECOVER) from memory each lap, reads entry side + braking point + player lateral, and pushes at the player accordingly. Collisions do NOT consume a life; they add +0.28 player damage and bump both cars sideways. Damage drives: (1) top-speed penalty up to -30% at full damage, (2) dodge-window shrink up to -50%, (3) 4 cockpit damage tiers (0/1/2/3) that light up a windshield crack overlay + an engine-smoke plume in cockpit-view.tsx, and (4) DNF at damage = 1.0 — mechanical failure triggers game over with "DNF — mechanical failure. Grudge wins." reason.
            L11 is a fresh race (startsNewRace: true, endLap: 3) — segmentFinalLap(11) returns 3, and advanceLevel resets the lap counter when transitioning in. On the L10 "Chequered flag" debrief, the card now shows a prominent "ENTER GRUDGE" primary CTA (L11 · 3-lap duel · rival copies you) via the eliteNext prop. Tapping it dismisses the card and bumps us into L11 via enterElite.
            Overtake telemetry is captured in the main race (L1-L9) and L10. Every time the player passes a rival (y crosses 0.5 going up), overtakes.ts pushes {entrySide, brakingPoint, playerLateral, recordedAtMs}; a player reaching L11 directly from L10 brings 5 slots of memory with them.

            NEEDS TESTING:
              1. Natural L10→L11 flow: finish L10 (long-press land-debug-next) → confirm "Chequered flag" debrief shows "ENTER GRUDGE" CTA with correct detail line.
              2. Tap ENTER GRUDGE → confirm card dismisses, header reads "LEVEL 11 / 12" (or similar), lap chip reads "L11 · GRUDGE | 0/3 | ...", crimson paper palette appears.
              3. Confirm a single Grudge rival renders (deep-crimson silhouette, larger than normal rivals) and no scripted side-car spawns alongside.
              4. Confirm Grudge radio callouts fire ("GRUDGE · copying your LEFT dive" / "RIGHT dive" / "late brake" / "falling back — resetting") as the AI picks tactics from memory.
              5. Collisions with Grudge → confirm damage HUD advances (tiers 0→1→2→3), windshield cracks appear, smoke plume renders on cockpit view, and NO life is consumed per hit.
              6. At full damage → confirm DNF triggers game over with "DNF — mechanical failure. Grudge wins." reason.
              7. REMATCH from L11 debrief → confirm clean reset back to L1 with damage/grudge cleared.
              8. No console errors, no crashes, no freezes. Game loop still runs at 60fps.

            Access: /salihub/land → tap play → long-press "land-debug-next" to skip levels. From L1 you need 10 long-presses to reach L11. Alternatively, finish L10 naturally and tap ENTER GRUDGE.

frontend_land:
  - task: "Land game — 9-level E2E gameplay"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/land/land-canvas.tsx, /app/frontend/src/games/land/levels.ts"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            Fleshed out the full 9-level SALIHUB Land spec in `land-canvas.tsx` (1213 lines).
            Features: chicane trio (L3), water + airborne straights (L4), aggressive rivals
            with mirror visibility (L5), banked velodrome with push-off dodge events on laps
            12-13 and midair explosion on lap 14 (L6), box-in dodge events + mirror loss at
            lap 15 (L7), bumper-cars + both mirrors gone by lap 20 (L8), and all-out L9.
            Throttle floor matches Air pattern — stuck + "THROTTLE FLOOR · STUCK AT LEVEL
            MINIMUM" warning + audible beep when dragged below the previous level's start.
            Dodge events render a shrinking-bar pill (testID surfaced via visible label
            "DODGE NOW!") and succeed when bank or throttle delta > 0.25 within DODGE_SEC
            (1.6s). Airborne banner flashes when car lifts > 0.6. 21-lap race ends with
            chequered-flag triggerGameOver.
            Mock IAP tier default is temporarily "author" so the Land gate opens for tests.
            To test: open /salihub/land then tap salihub-play-land. The game surface
            auto-advances L1→L2 (prep roll-up ~8s, lights sequence ~3.5s). Move the MGC
            right cluster to 1.0 throttle so the lap counter advances. Verify no crashes.
  - task: "Land game — High-score persistence"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/land/highscores.ts"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            AsyncStorage key `mee.land.scores.v1` (surfaced on the Land start screen as
            the local leaderboard). `recordRun` returns {slot, isNewRecord, previousBest}
            which the recap card consumes. Needs smoke test: play one short run, verify
            the score appears on the Land start screen after game-over.
  - task: "Air game — Voice cues fire per level"
    implemented: true
    working: "NA"
    file: "/app/frontend/src/games/air/voice.ts, /app/frontend/src/games/air/air-canvas.tsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: true
    status_history:
        - working: "NA"
          agent: "main"
          comment: |
            16 pre-generated MP3 callouts bundled in `assets/sounds/air/`. `useAirVoice`
            allocates one expo-audio player per cue, only one plays at a time, and
            `once: true` guards against repeats. Verified assets exist. Needs E2E check
            that `l1_cleared`, `l1_rotate`, `l2_lock_coords`, `throttle_stuck` and
            `level_clear` actually fire during Air gameplay (no console errors, audio
            objects live). Expo Go / web audio may silently fail — surface any errors
            seen in the dev console.

agent_communication:
    - agent: "main"
      message: |
        June 2026 — SECOND E2E pass on SALIHUB Land + Air after applying fixes from iteration_39.

        FIXES APPLIED SINCE iteration_39 (all per the previous testing agent's RCA):
          • Land `resetRun` stale-closure fix via `mgcRef` in `land-canvas.tsx` (lines 109-111).
          • Air `resetRun` stale-closure fix via `mgcRef` + `voiceRef` in `air-canvas.tsx`
            (lines 120-123) — this was the outstanding P0 noted in iteration_39.
          • `boxRef` in `land-canvas.tsx` (lines 119-123) so `checkCollisions` reads the
            actual measured surface (fixes P1 oversized hitboxes).
          • `runLevelLogic` case 4 now uses `_spec` for the L4 water-jump airborne +30 bonus.
          • `raceStartMsRef.current = ts()` set at the green-light frame (line ~500) so the
            Game Over TOTAL timer is non-zero even if the player dies before lap 1 (P3).
          • `triggerGameOver` records race time without lap completion.
          • Difficulty rebalance: softer rival spawn rates, L1 rivals cleared on advance,
            less aggressive lane-seeking so a natural 21-lap finish is reachable.
          • UI polish: view toggle enlarged (>=44px), hidden on game over, moved above
            the debrief card; warning banner lifted out of cockpit so it also renders in
            EXTERIOR view; `onExit` wired on `LandGameOverCard`.

        WHAT TO VERIFY (please re-run `/app/tests/land_e2e_flow.py` and add Air checks):
          1. Land: play.tsx tier gate still works (no bounce back to start — tier mock is
             forced to "author" in `src/lib/iap.mock.ts`).
          2. Land: L1 → L2 auto-advances at ~8s, red/yellow/green at ~3.5s, L3 at ~12s
             WITHOUT the run resetting to L1 (regression of the mgcRef fix).
          3. Land: throttle slider at the bottom → floor warning fires.
          4. Land: EXTERIOR view also renders warning + lap HUD.
          5. Land: a natural 21-lap finish is now reachable with full throttle + basic
             steering (iteration_39 reported 0 laps completed — this is the big one).
          6. Land: Game Over card renders with per-level table, REPLAY, EXIT; REPLAY
             restarts a fresh run from L1.
          7. Land: high score persists on the start screen after a run.
          8. Air: moving throttle or level does NOT reset SPD back to 12 or re-fire
             "Tower clears Alpha-One" (regression of the Air mgcRef/voiceRef fix).
          9. Air: `l1_cleared`, `l1_rotate`, `l2_lock_coords`, `throttle_stuck`,
             `level_clear` audio cues fire without console errors (OK if web audio is
             silent — surface any JS errors).

        VIEWPORT: 844x390 landscape (portrait collapses MGC to ~2px).
        IAP MOCK: `DEV_DEFAULT_TIER` in `src/lib/iap.mock.ts` is currently "author" — keep
        this intact until testing passes.
        PREVIEW: http://localhost:3000. Preview URL:
        https://mee-preview.preview.emergentagent.com.

    - agent: "main"
      message: |
        Prior session context (kept for continuity):

        CONTEXT
          • Full 9-level Land logic is now implemented (chicanes, airborne, banking,
            dodge events, mirror loss, bumper cars, final lap, 21-lap total). Code is
            at `/app/frontend/src/games/land/land-canvas.tsx` (1213 lines). Supporting
            spec: `/app/memory/land_game_spec.md`.
          • Mock IAP (`/app/frontend/src/lib/iap.mock.ts`) was temporarily patched to
            default to the "author" tier so the Land game gate opens on a fresh
            preview. This is marked with a comment and will be reverted at the end of
            the session.
          • SALIHUB wheel: tap the green "L" slice (testID `salihub-slice-tap-land`)
            then press the play button (`salihub-play-land`) to enter the game.
          • Game surface renders inside the MGC. Right vertical slider = throttle;
            left + right bank bars steer. Full-throttle (right slider = 1.0) is
            needed to progress through laps at a reasonable pace.

        WHAT TO TEST
          1. /salihub screen renders, 3 of 7 unlocked (S, A, L), tapping the Land
             slice navigates to /salihub/land with the hero F1 car visible.
          2. Tapping Play lands on /salihub/land/play with the MGC console around
             a graph-paper track. No crashes, no "WebView not supported" text.
          3. Prep (L1) rolls into Lights (L2) on its own after ~8s. Red → Yellow →
             Green lights visible mid-screen. On green the car starts rolling.
          4. Dragging the throttle below the level floor should surface
             "THROTTLE FLOOR · STUCK AT LEVEL MINIMUM" with an audible beep.
          5. Flip the EXTERIOR / COCKPIT toggle (top-right corner). Both views
             should render without error.
          6. Air game regression: open /salihub/air then press Play. Smoke-check
             that no audio-related JS errors spam the console.
          7. Game-over recap: trigger a crash (set throttle 0 for a long time,
             then let rivals hit you) or let the race finish, and verify the
             LandGameOverCard renders with the per-level stat table.

        KNOWN ISSUES / GAPS
          • None reported — this is the first full E2E run of the Land game.
          • The frontend is served on http://localhost:3000. Preview URL is
            https://mee-preview.preview.emergentagent.com.

frontend_latest:
  - task: "Space game — GameOverCard refactor"
    implemented: true
    working: true
    file: "/app/frontend/src/games/space/game-over-card.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        - working: true
          agent: "testing"
          comment: |
            Iteration 38: recap card unchanged visually, SCORE/NEW HIGH/REPLAY all work.
  - task: "Space game — L9 physics tuning pass"
    implemented: true
    working: true
    file: "/app/frontend/src/games/space/space-canvas.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        - working: true
          agent: "testing"
          comment: |
            Iteration 38: passive L9 ends in 8.6–9.1s with "Crossed the event horizon.",
            EVENT HORIZON 100%, GRAVITY BONUS +36. Final values:
              BH_GRAV_STRENGTH 0.025, BH_PULL_MAX 0.2, BH_RESIST_STRENGTH 0.26,
              BH_RAMP_SEC 10.
  - task: "Space game — L2 mechanic banner polish"
    implemented: true
    working: true
    file: "/app/frontend/src/games/space/space-canvas.tsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
        - working: true
          agent: "testing"
          comment: |
            Iteration 38: mechanic banner is now hidden while the coord-lock prompt is
            open — no overlap on L2. "Lock Earth coordinates?" shows cleanly.

frontend_latest:
  - task: "Space game — L9 Event Horizon ending"
    implemented: true
    working: true
    file: "/app/frontend/src/games/space/space-canvas.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        - working: false
          agent: "testing"
          comment: |
            Iteration 33: L9 'Crossed the event horizon.' never fires. Ship settled at x≈0.717
            (just left of BH_CENTER_NX=0.72) and ran for 30s with no game over.
        - working: false
          agent: "testing"
          comment: |
            Iteration 34: ending fires correctly (reason + 94% metric) but in ~117ms — too fast.
        - working: false
          agent: "testing"
          comment: |
            Iteration 35: ending never fires again — throttle floor gave free resist that beat pull cap.
        - working: true
          agent: "testing"
          comment: |
            Iteration 36: ALL 5 CHECKS PASS. Passive L9 ends in ~5.3s with "Crossed the event horizon."
            and "100% into the well". GRAVITY BONUS +20 pts. Full throttle survives L9 (ship pinned at
            left edge, Hull breach ending triggered by debris after 29s instead). L1→L2 still auto-advances.
        - working: true
          agent: "main"
          comment: |
            Minor code tidy-up — extracted L9_START_SHIP_X / L9_START_SHIP_Y / L9_HORIZON_RADIUS as
            module-level constants so the entry useEffect, jumpToLevel, and the recap EVENT HORIZON %
            all read from one source of truth. Physics unchanged.

test_plan_prev:
  current_focus:
    - "Font Preview floating card (long-press → modal)"
    - "Preview-mode 1-template limit + alert"
    - "Editor refactor (constants + styles + reading themes + font picker modules)"
    - "pointerEvents deprecation cleanup"
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

agent_communication:
    - agent: "main"
      message: |
        Iteration 5 done. Focus: no-cost feature set, tier-ladder ready.

        A. **AI/translation features REMOVED**. `ai_assist` and `translate_doc` no longer exist as feature keys or paywall bullets — the app makes zero LLM calls. Multilingual UI stays via JSON files (Advanced); multilingual spell-check comes from OS-native APIs (Advanced); handwriting is native OS (Premium). All zero-cost per user.

        B. **Font ladder**: catalog grew from 29 → 74 (Free 29 / Studio +15 / Advanced +15 / Premium +15). Backend returns `min_tier` per font. Frontend `Fonts` tab now shows a tier lock chip on rows above the user's effective tier and disables tap; badge lists still work; Studio-tier user sees 44 fonts unlocked, etc.

        C. **Templates library** (v3.00's originally-planned feature, now available per-tier via `min_tier`):
           - 4 categories: Agility & Plans, Business & Office, Career & HR, Data & Forms
           - Free: Meeting Agenda, Memo, Resume, Grant or Funding Application
           - Studio: Daily & Weekly Calendar, Meeting Minutes, Cover Letter, Project Management
           - Advanced: Meal & Task Planner, Executive Summary, Behavioural Questionnaire, Project Risk Register
           - Premium: Generic Checklist, Board Resolution, HR Onboarding Checklist, Time Sheet & Order Form
           - New backend endpoints `GET /api/templates` and `GET /api/templates/{id}`
           - Frontend: second FAB on the Documents tab opens the templates picker; tapping a free template creates a new doc from that HTML; tapping a locked template opens the paywall.

        D. **Server-side trial**. Trial is now stored per device_id (and per user_id when authed) in Mongo. New endpoints `POST /api/trials` and `GET /api/trials/mine?device_id=…`. `src/lib/iap.ts` uses server as source of truth with local fallback so reinstalling the app cannot re-arm the trial.

        E. **App icon = MEE tiles**. Regenerated `assets/images/icon.png`, `adaptive-icon.png`, `favicon.png`, and `splash-image.png` using Pillow — three black rounded tiles with white bold M/E/E on the cream background matching the APPEARANCE default. No more generic Expo template icon.

        Regression: fonts count now 74 (was 29). Any hard-coded "29 fonts" assertion should be updated.

        Preview URL: https://mee-preview.preview.emergentagent.com. API base same host + /api.

        Please verify:
          Backend:
            1. GET /api/fonts returns 74 items; every item has min_tier ∈ {free, studio, plus, premium}. Grouping by min_tier gives 29 / 15 / 15 / 15.
            2. GET /api/fonts?license=OFL returns only OFL fonts, still includes new families like Source Sans 3, Cardo, Pacifico.
            3. GET /api/templates returns 16 items. Grouping by min_tier gives 4 / 4 / 4 / 4. Every item has id, name, category ∈ {"Agility & Plans","Business & Office","Career & HR","Data & Forms"}, min_tier, icon, description.
            4. GET /api/templates/agenda returns the full template with an `html` field containing "<h1>Meeting Agenda</h1>".
            5. GET /api/templates/does-not-exist returns 404.
            6. POST /api/trials with {"device_id":"testdev1","tier":"studio"} returns tier=studio, already_used=false, ends_at ~10 days ahead.
            7. Repeating step 6 with the same device_id returns already_used=true and does NOT create a new trial.
            8. POST /api/trials with tier="free" returns 400.
            9. GET /api/trials/mine?device_id=testdev1 returns the stored trial.
           10. GET /api/trials/mine?device_id=neverused returns null (200 body "null").

          Frontend (390x844):
            1. Documents tab shows TWO FABs bottom-right: a bordered grid icon (testID documents-templates-fab) then the red plus (documents-create-fab).
            2. Tapping documents-templates-fab opens the templates picker with 4 category groups. Meeting Agenda (testID template-agenda) is unlocked; Cover Letter (template-cover_letter) has a STUDIO chip and tapping it opens the paywall (testID paywall).
            3. Tapping the free Meeting Agenda inserts a template document and navigates to /editor/<id>.
            4. Fonts tab header count reads "74 fonts" (not 29). Scrolling reveals rows with tier lock chips like "STUDIO" / "ADVANCED" / "PREMIUM".
            5. Paywall taglines updated: Studio card mentions "44 fonts, tables, timer, snippet presets"; Advanced mentions "Cloud sync, multilingual UI, templates, 59 fonts total"; Premium mentions "Custom fonts, .docx export, 74 fonts, Premium templates". None of the tiers mention "AI writing assist" or "Full-document translation".


        1. **App-wide background picker** (all tiers, free feature). Four choices — Cream (default), White, Grey, Off-white — with a proper swatch picker in Settings → APPEARANCE. Persisted to storage key `settings.background`; applied to every screen (Documents, Fonts, Settings, Licenses, Editor) and to the bottom tab bar via a lightweight `BackgroundProvider` context (`src/lib/background.tsx`).
        2. **Tier rename**: v3.00 "Plus" → "Advanced" everywhere the user sees the name. Product ID stays `my_easy_editor_plus` (RevenueCat identifier is stable, only the display name changes).
        3. **Licenses & Credits screen** at `/licenses` (linked from Settings → About). Fonts grouped by license (SIL OFL, Apache, Ubuntu). Software libraries listed. Copy-to-clipboard button on the top-right dumps a ready-to-publish attribution block.
        4. **Upgraded in-fonts license modal**: now includes a "See all licenses" button that jumps to `/licenses`.
        5. **4-tier system with paywall + feature locks + 10-day trial** (from previous iteration, still intact after the rename).

        Preview URL: https://mee-preview.preview.emergentagent.com
        API base: same host + `/api`.

        Please verify (frontend, 390x844 viewport):
          1. Settings → APPEARANCE section is visible. Four swatches (testIDs bg-swatch-cream, -white, -grey, -offwhite) each with the label under it. Tapping Grey turns the current-screen background grey. Switching to White and back to Cream also works. Selected swatch shows a check mark.
          2. Background change is app-wide: switch to Grey in Settings, then tap Documents tab, tap Fonts tab, tap Licenses & Credits (from Settings → About) — every screen and the tab bar should carry the grey background.
          3. Setting persists across a reload of the preview URL.
          4. Settings → PLAN section:
             - `setting-upgrade` opens paywall. Paywall shows three tier cards with names "Studio", "Advanced", "Premium" (NOT "Plus"). The middle card's Buy button reads "Buy Advanced · $49.99".
             - The Cloud Sync card in Settings, while on Free tier, shows "Requires Advanced or higher" (NOT "Requires Plus or higher").
          5. Settings → ABOUT → "Licenses & Credits" (testID setting-licenses) navigates to the Licenses screen. Screen shows FONTS section grouped by license (SIL Open Font License 1.1 with 27 fonts, Apache 2.0 with 1 font Roboto, Ubuntu Font Licence with 1 font Ubuntu), each group has a license badge and expands the license modal on tap. Software libraries section lists React Native, Expo, Feather, etc. Top-right copy icon (testID licenses-copy) triggers an alert "Copied".
          6. Fonts tab: tap any license badge (e.g. filter chip OFL then tap the OFL badge on Fraunces row) — the license modal now has BOTH "Read full license" AND "See all licenses" (testID license-see-all) links; the second link takes you to /licenses.
          7. Editor (Untitled document): the Reading theme picker (editor-theme-toggle) shows Sepia and Focus rows with locked chips reading "STUDIO" and "ADVANCED" respectively (NOT "PLUS"). Tapping either locked row closes the theme picker and opens the paywall.

          Regression backend spot-check:
          1. GET /api/  still {status: ok}
          2. GET /api/fonts still returns 29 fonts
          3. POST /api/documents still creates a document (anonymous, backward-compatible)


        BUG FIX (P0): The user reported "clicking Untitled document gives me an error — React Native WebView does not support this platform". The editor used react-native-pell-rich-editor (WebView based) which the web preview cannot render. Added a full web fallback: `src/components/web-editor.tsx` renders a contentEditable div on Platform.OS === "web" with its own toolbar (bold/italic/underline/strike/H1-3/lists/quote/alignment/table/undo/redo). The mobile experience via Expo Go is unchanged.

        NEW FEATURES:
        1. Table Support — 5 preset sizes (2×2, 3×3, 4×3, 5×4, 6×5) via a bottom sheet. Works on both native (inserts HTML into RichEditor) and web (inserts into WebEditor via execCommand).
        2. Snippet Presets — snippet composer now has a "Save current" button that persists a preset (style + font family) via storage key `snippet.presets` (JSON array). Presets appear as chips below the styles; tap to load, long-press to delete.
        3. Distraction Timer — appears only when the reading theme is Focus. 25-minute pomodoro with start/pause/reset. Completed sessions bump stats (streak + sessions + minutes). Persisted via `focus.total_minutes`, `focus.streak_days`, `focus.last_day`, `focus.total_sessions`.
        4. Cloud Sync Beta — Emergent Google Auth wired up per playbook.
           New backend endpoints: POST /api/auth/session, GET /api/auth/me, POST /api/auth/logout.
           Documents are user-scoped: when authenticated, list/get/create/update/delete only touch documents where user_id matches the current user; when anonymous, only documents with user_id null are visible (backward-compatible with existing anonymous docs).
           Frontend: `src/lib/auth.tsx` provides AuthProvider + useAuth. Settings tab has a new "CLOUD SYNC · BETA" card with Google sign-in / signed-in state / sign-out.

        Preview URL: https://mee-preview.preview.emergentagent.com (API base: same host + /api).

        Please verify:
          Backend (regression + auth):
            1. GET /api/  still returns {status: ok}
            2. GET /api/documents  works without auth (anonymous docs)
            3. POST /api/documents  without auth creates a doc with user_id=null (do not assert on user_id, but new doc appears in the anonymous list)
            4. Full CRUD flow anonymous (create → get → put → delete)
            5. GET /api/fonts still returns 29 fonts; UBUNTU filter still returns 1
            6. GET /api/auth/me without Authorization → 401 detail "Not authenticated"
            7. POST /api/auth/session with body {"session_id":"bogus"} → 401 detail "Invalid session"
            8. POST /api/auth/session with body {"session_id":""} → 401 detail "Missing session_id"
            9. POST /api/auth/logout without Authorization → 200 {success: true}
           10. Sending an Authorization header with an invalid token to GET /api/documents still lists the anonymous docs (invalid token is treated as anonymous), NOT 401.
          Frontend (web preview 390x844):
            1. Opening any Untitled document from the Documents list navigates to the editor which now shows a paper-tone canvas with the banner "Preview & light edit. Scan the QR to open in Expo Go…" and a functional contentEditable surface (testID web-editor-surface). No "WebView not supported" text.
            2. Typing in the surface updates the header word/char counter and triggers autosave (Saved timestamp).
            3. Web toolbar (below editor) has 16 buttons including B/I/U/S, H1/H2/H3, list icons, quote, alignment, table (testID web-toolbar-table), undo/redo. Tapping table opens the table modal (editor-table-modal) with 5 size choices; picking 3×3 inserts a table into the editor.
            4. Reading theme picker (editor-theme-toggle) → Focus (editor-theme-focus) hides the sub-bar AND mounts the distraction-timer (testID distraction-timer) with timer-start / timer-stats / timer-reset. Timer stats modal (timer-stats-modal) renders 3 stat boxes.
            5. Snippet composer (editor-more → editor-snippet-open): save preset (snippet-save-preset → snippet-preset-name + snippet-preset-confirm) creates a chip in the PRESETS row; tapping a preset chip loads it (style + font). Long-press deletes.
            6. Settings tab shows a "CLOUD SYNC · BETA" section with a "Sign in with Google" button (setting-sign-in). Do NOT complete the OAuth flow — just verify the button + copy render.

    -agent: "main"
    -message: |
        INNARDS GAME — PHASE B SHIPPED (L3 Stomach + L4 Pressure Hull).
        Removed the Phase A hard-stop; renamed PHASE_A_MAX_LEVEL → PHASE_B_MAX_LEVEL = 4 (old symbol still exported for compat).
        New files:
          - /app/frontend/src/games/innards/stomach-scene.tsx  (L3 hand-drawn SVG: rugae folds, drifting food particles, rising gas bubbles, pylorus pit, camera-flash burst)
          - /app/frontend/src/games/innards/acid-scene.tsx     (L4 hand-drawn SVG: acid pool with sloshing double sine waves, rising steam bubbles, floating hull-flake debris, corrosive splash wash, danger strobe border)
        Updated:
          - innards-canvas.tsx: new refs (photoFlash, hullIntegrity, splash, nextSplashAt, warningRef); L3 tick drives auto-snaps every (maxDuration/photoOps) sec, awards PHOTO_BONUS=25 each, +300 L3 clear bonus on advance; L4 tick drives continuous acid burn scaled by throttle shield + periodic splash events, awards +600 clear bonus on survival, +150 consolation on hull breach; Phase B hard-stop fires "paused" debrief after L4; beacon dismissal bug fixed (deadline-ref-driven, no longer depends on stale `showBeacon` state)
          - cockpit-view.tsx: new optional `hullIntegrity` prop renders a 3-color (green/amber/red) hull integrity bar at the bottom of the porthole on L4
          - game-over-card.tsx: phase note updated to Phase B with L5–L9 Phase C pipeline copy
          - levels.ts: constant renamed
        Please run a frontend-only pass that:
          1. Launches /salihub/innards (Dev mock tier = "studio" unlocks it) and taps START.
          2. Watches L1 auto-advance at ~8s to L2.
          3. Confirms the HOMING BEACON prompt (top-right) opens for 5s on L2 and self-dismisses on timeout (do NOT tap it) — this is the regression I just fixed.
          4. Lets L2 auto-advance at ~14s to L3 (Stomach Arrival). Verifies the stomach-scene renders (visible rugae, bubble column, dark pit on the right) and that "AUTO-SNAP · +25" briefs fire periodically, score accrues.
          5. Lets L3 auto-advance at ~22s to L4 (Pressure Hull). Verifies a HULL bar is visible at the bottom of the porthole starting at ~99%, that the acid pool + yellow surface wave renders, and that "ACID SPLASH — hull damage!" briefs fire every ~4.5s with the HULL % dropping each time.
          6. Lets L4 run to completion (maxDuration=60s). Expect the EXPEDITION DEBRIEF card to show title "Pressure hull held. Phase B complete · +600", REACHED "L4 · Pressure Hull", PHOTOS > 0, BEACON "—" (since we never tapped), and a "PHASE B" phase-note describing L5–L9 as scripted-but-not-shipped.
          7. REMATCH button restarts a clean run (score resets to 0, back to L1).
        Known non-issues:
          - Writer is never required to touch the sliders; floor-stuck banner is expected to show throughout once the game has engaged (throttle stays at 0).
          - AsyncStorage high-score list under key `mee.innards.scores.v1` is written each run; `★ NEW PERSONAL BEST` chip may appear on the first full playthrough of this session.
        Tests to skip:
          - Space, Air, Land games (unchanged this drop).
          - MGC console internals.
          - Dev mock tier rollback (deliberately still "studio" until SALIHUB ships all 7 games).
    -agent: "main"
    -message: |
        INNARDS GAME — PASS D SHIPPED (Telemetry + 3 early-game fixes + L10 dual branches).
        Max level is now 10.

        Changes since last testing pass:
          1. /app/frontend/src/games/innards/telemetry.ts (NEW) — Persists up to 5 runs
             of hazard/sample/beacon/outcome data under `mee.innards.telemetry.v1`.
             Consumed by L10 to drive Path A/B.
          2. L2 fix — missing the homing beacon window no longer kills the run; it
             writes a `beaconMissed` telemetry event that will surface harsher at L12.
          3. L3 fix — Stomach Arrival now has a real objective: 2 sample pods drift
             by and the writer taps to collect (mucosa/chyme/bacteria). Score bonus
             + telemetry entry for L10.
          4. L4-L7 anatomy pass — levels.ts now reads consistently:
             L4 Acid Breach (stomach), L5 Pyloric Ledge (duodenum),
             L6 Small Intestine (flush), L7 Villi Boundary (intestinal wall).
          5. L10 "The Colony" (NEW) — dual branch based on L9 outcome:
             * Path A (after L9b WIN / worm rescue) — Foresight run: re-entry with
               telemetry-marked hazards. File: colony-scene.tsx.
             * Path B (after L9a FAIL / siege) — Forensic replay puzzle: writer
               picks the correct cause of death from multiple-choice cards.
               File: colony-puzzle-overlay.tsx.
          6. /app/frontend/app/salihub/[slug]/play.tsx — Innards maxLevel 9 → 10.
          7. DEV flags in innards-canvas.tsx are RESTORED: DEV_START_LEVEL = 1,
             DEV_START_L9_SIEGE = false. Game starts cleanly from L1.

        PLEASE RUN A FULL FRONTEND REGRESSION on /salihub/innards/play. The game
        should play itself end-to-end (every level auto-advances by time). No
        manual MGC input required.

        Critical checks:
          1. Launch /salihub/innards and confirm Innards is unlocked (dev tier =
             studio). Tap START (testID `salihub-play-innards`) — lands on
             /salihub/innards/play.
          2. Header reads "LEVEL 1 / 10" (NOT 1/9 and NOT 1/12).
          3. L1 auto-advances at ~8s. No crashes.
          4. L2 — let the HOMING BEACON window self-dismiss (do NOT tap). Game
             MUST continue into L3 (no run-ending fail). Watch for a brief
             "BEACON MISSED · logged for later" or equivalent telemetry note.
          5. L3 Stomach Arrival — confirm two sample pods appear, tap each to
             collect (testIDs `innards-sample-pod-0`, `innards-sample-pod-1` if
             surfaced; otherwise tap the visible pods). Score + "SAMPLE COLLECTED"
             briefs should fire. L3 auto-advances at ~22s.
          6. L4 Acid Breach — HULL meter visible; name reads "Acid Breach".
          7. L5 Pyloric Ledge — green scene; name reads "Pyloric Ledge".
          8. L6 Small Intestine — blue scene; name reads "Small Intestine".
          9. L7 Villi Boundary — pink capillary scene; name reads "Villi Boundary".
         10. L8 Bloodstream Fork — purple wave scene with CREST meter.
         11. L9 — passive play lands on siege (writer never pulls throttle down,
             so L8's throttle average stays ≥ 0.85 → siege/loss). HULL meter drains.
         12. L10 — because L9 ended in siege, Path B (Forensic replay puzzle)
             should mount. Expect a puzzle overlay with multiple-choice cards
             (testID `innards-colony-puzzle` if surfaced). Writer should be able
             to see the cards even without tapping; after maxDurationSec=40 the
             level auto-resolves.
         13. The debrief card should show REACHED "L10 · The Colony" with a final
             score reflecting telemetry bonuses.
         14. REMATCH button restarts a clean run from L1 — DO NOT regress to L3.

        Known non-issues:
          - Writer never touches sliders → "THROTTLE FLOOR · STUCK AT LEVEL
            MINIMUM" is expected to show throughout once the game has engaged.
          - BEACON row of the debrief will read "—" or "MISSED" (untapped).
          - AsyncStorage score is written under `mee.innards.scores.v1`.
          - AsyncStorage telemetry is written under `mee.innards.telemetry.v1`.

        Tests to skip:
          - Space, Air, Land games (unchanged this drop).
          - MGC console internals.
          - Backend endpoints (unchanged; Innards is 100% offline).


    -agent: "main"
    -message: |
        INNARDS GAME — PHASE C SHIPPED (L5 Bile Ledge, L6 Flushed Onward, L7 Boundary Stab, L8 Tsunami Crest, L9 Immune Siege / Worm Rescue).
        PHASE_B_MAX_LEVEL → PHASE_C_MAX_LEVEL = 9 (old aliases kept for compat in levels.ts).
        New files (all under /app/frontend/src/games/innards/):
          - ledge-scene.tsx      (L5 hand-drawn SVG: bile shelf, stranded)
          - flush-scene.tsx      (L6 hand-drawn SVG: forced water flush)
          - stab-scene.tsx       (L7 hand-drawn SVG: gut wall + capillaries)
          - crest-scene.tsx      (L8 hand-drawn SVG: tsunami wave building)
          - endgame-scene.tsx    (L9 dual mode: `siege` red WBC swarm vs `rescue` worm)
        Updated:
          - innards-canvas.tsx: added runTick branches for L5/6/7/8/9 and the L8→L9 branching (end-of-L8 throttle average over last 6s; avg ≥ 0.85 → L9a siege/loss, avg < 0.85 → L9b rescue/win). Secondary meters (FLUSH, STAB, CREST, RESCUE) rendered via new generic `secondary` prop on cockpit-view. L9a drains hull like L4. L9b writes +2000 win bonus on rescue=1.0.
          - cockpit-view.tsx: new optional `secondary` prop renders a 2nd meter under the hull bar with configurable label/value/tone.
          - game-over-card.tsx: endgame copy supports outcome="win" / "fail" with the new +2000 / +500 / +400 bonuses.
          - levels.ts: PHASE_C_MAX_LEVEL added; INNARDS_LEVELS now carries 9 entries (names/themes/start throttle/duration all set).

        SCREENSHOT QA (just completed, 844×390 landscape):
          - L5 Bile Ledge: green ledge scene renders, FLUSH meter animates up.
          - L6 Flushed Onward: blue water-rush scene renders, high scroll speed visible.
          - L7 Boundary Stab: pink capillary wall scene renders, STAB meter animates.
          - L8 Tsunami Crest: purple wave scene renders, CREST meter animates to 25% in 5s.
          - L9 Rescue (branch = win): expedition debrief card shows "Worm's grace · expedition complete · +2000" with ★ NEW PERSONAL BEST chip.
          - L9 Siege (branch = loss): red WBC swarm scene renders with HULL meter slowly draining.
        Branching logic (L8 → L9) was verified functionally by forcing the DEV_START_L9_SIEGE toggle: endgame-scene mounts with mode="siege" or mode="rescue" accordingly.

        PLEASE RUN A FULL FRONTEND GAME-LOOP TEST on /salihub/innards/play. The game should play ITSELF end-to-end with no manual input required (every level auto-advances by time, and throttle floors are respected).
          Required flow:
          1. Launch /salihub/innards (tier is already "studio" via dev mock, so Innards is unlocked) and tap START to reach /salihub/innards/play.
          2. Watch L1 (Plate & Pills) auto-advance at ~8s.
          3. L2 (Esophagus) — the HOMING BEACON prompt should NOT be tapped (let it self-dismiss). L2 auto-advances at ~14s.
          4. L3 (Stomach) — expect periodic "AUTO-SNAP · +25" briefs; L3 auto-advances at ~22s with a "STOMACH CLEARED · +300" bonus.
          5. L4 (Pressure Hull) — HULL meter visible at bottom of porthole, acid splashes every ~4.5s. L4 auto-advances at ~60s with "HULL HELD · +600".
          6. L5 (Bile Ledge) — green scene, FLUSH meter on cockpit. Auto-advances at ~30s with "FLUSH INCOMING · +200".
          7. L6 (Flushed Onward) — blue scene, forced scroll. Auto-advances at ~20s with "GUT SPRINT CLEARED · +400".
          8. L7 (Boundary Stab) — pink scene, STAB meter fills with throttle floor (0.65). Breach fires earlier than the 35s timeout; expect "WALL BREACHED · +500".
          9. L8 (Tsunami Crest) — purple scene, CREST meter. Last 6s of L8 the engine samples the throttle average (will be ≥ 0.85 because L8's floor is 0.8 and L9's floor is 0.7, and no manual push-down happens). Expect "CRESTED HOT · +600 · routing to BLOODSTREAM" → L9 routes to siege.
         10. L9 (Immune Siege) — red/purple scene, HULL meter drains; expect the debrief card "Lost to the swarm · heroic failure · +500" or "Swarm overwhelmed the hull · +500" at timeout.
         11. The debrief card should show REACHED "L9 · Immune Siege / Worm Rescue" with a final score in the 2000s range.
          Known non-issues:
            - Writer never touches the sliders, so "THROTTLE FLOOR · STUCK AT LEVEL MINIMUM" is expected to show for the entire run after L1.
            - BEACON row of the debrief will read "—" (untapped).
            - AsyncStorage score is written under `mee.innards.scores.v1`.
          Tests to skip:
            - Space, Air, Land games (unchanged this drop).
            - MGC console internals.
            - Backend endpoints (unchanged; Innards is 100% offline).
          IMPORTANT: Do NOT alter DEV_START_LEVEL or DEV_START_L9_SIEGE at the top of innards-canvas.tsx — both must stay at the production defaults (1 and false). Those are present only for screenshot QA.


    -agent: "main"
    -message: |
        LAND GAME — PASS B (Level 10 "Blind") SHIPPED AND VERIFIED.
        Iteration 63 found 1 HIGH (audio never started), 2 MEDIUM (header 9/9 on L10, race clock not armed), several LOW.
        Main agent fixed all 3 HIGH/MEDIUM + half the LOW issues. Iteration 64 re-tested and found a CRITICAL regression the HIGH fix introduced: `useEngineAudio()` returned a fresh object every render, which made `resetRun` reinitialise every frame (via its `engine` dep), leaving the game stuck on L1. Testing agent itself patched `/app/frontend/src/games/land/engine-audio.ts` line 115 to `useMemo` the returned object — stable identity. After that single-line patch the whole pass goes GREEN.
        Pass B verified features:
          - L10 "Blind · ARC ONLY" badge, all mirrors hidden, proximity arc with 1-3 glowing blips.
          - Stereo engine drone (`outboards-mid.wav`) loaded and panned (~670 volume changes in 5s during an L10 window), pauses cleanly on death and on REMATCH.
          - Delayed pit-radio calls fire ~1.6s after threat detection.
          - Race clock armed on L10 entry: debrief TOTAL shows e.g. 0:08.4, no longer 0:00.0.
          - Header reads "LEVEL 10 / 12".
          - Lap chip reads "L10 · BLIND | 0/21 | RACE 0/21" at entry.
          - REMATCH from L10 cleanly returns to L1 with SCORE 0, LIVES 3, mirrors restored.
        Low-priority cosmetic issues deferred to a later polish pass (EXTERIOR button overlap, crash banner / lap chip overlap, "lap 1" wording when LAPS shows 0/21).
        Next up: Pass C — Level 11 "The Grudge" (3-lap duel). User specified: rival mimics the player's last 5 overtakes (entry side + braking point); damage model affects top speed, dodge window, visual cracks + smoke on cockpit, DNF risk at high damage.

    -agent: "main"
    -message: |
        HIGH SEAS — iteration 73 follow-ups applied. Six fixes landed before the retest:
          1. L12 fuel-drain base bumped from 0.014 → 0.017/s so "ran-out" is reachable even with coord-lock + floor cruise (drain ~0.023/s × ~47s = DRY before dock).
          2. triggerGameOver's fallback sort now has the player-DNF-last rule → a DNF player never outranks DNF rivals, and PLC reads 30/20/10 on the top three rivals with "—" on the player row.
          3. awardPodiumBonuses got the same rule so a hull-breach DNF after a debug-jump no longer awards +30.
          4. Cockpit opaque sky/water Rects removed in cockpit-view.tsx so the high-seas-canvas sun glint, breaking crests, V-wakes, buoys and rivals are actually visible through the windshield.
          5. game-over-card.tsx victory ribbon now gated on `isPlayer && podiumBonus > 0` (plus isNewRecord) so DNFs no longer show "First time on the podium."
          6. debugJumpedRef guard already in place on awardPodiumBonuses (via computeStandings helper).

        REFACTOR (P1 — pure helpers only):
          - Extracted `/app/frontend/src/games/high-seas/helpers.ts` (171 lines) with ts(), mixColor(), rollLapSec(), scoring constants, tunables, and a shared computeStandings() that replaces the duplicated ~90 lines of sort+bonus logic in triggerGameOver and awardPodiumBonuses.
          - high-seas-canvas.tsx: 2285 → 2160 lines. No behaviour changes.

        PLEASE RE-RUN the High Seas frontend test on /salihub/high-seas/play at 844×390 to verify:
          - FIX1 (fuel pill vs sonar layout) still passes.
          - FIX2 (DNF player sort + "podium" ribbon): on a L3 crash DNF the player row should sit BELOW Ming/Singh/King and show PLC "—" / FL "—"; the ribbon should NOT appear. On a debug-jumped L11 hull-breach DNF the player must NOT be rank 1 and must NOT get +30 PODIUM.
          - FIX3 (L10 radio repetition): unchanged.
          - FIX4 (L12 "ran-out"): with coord-lock ON and throttle at the floor, fuel must hit 0 before the dock, triggering the "FUEL DRY · DRIFTING TO DOCK" / "RAN DRY" ending.
          - FIX5 (visual overhaul): sun glint, breaking crests, twin V-wake and hull shadow must be visible through the cockpit windshield now that the opaque sky Rect is gone. Buoys/rivals must be visible.
          - FIX6 (warnBanner on L12): warn banner sits ABOVE/CLEAR of the FUEL pill (banner top ~58, fuel top 44+23=67 — some overlap is still possible on narrow viewports; please measure).
        Tests to skip: Backend, Space, Air, Land, Innards games, MGC console internals.
        Known non-issues: Writers can long-press the top-left to debug-jump levels — this is intentional for QA and is now guarded from awarding the podium bonus.

    -agent: "testing"
    -message: |
        High Seas iteration 77 PASS. All 6 iteration-73 fixes now verified across 844×390:
          - FIX1 (fuel pill vs sonar/lives): pass.
          - FIX2 (DNF player sort + ribbon + debug-jump guard): pass on natural L3 crash, debug-jumped L10/L11/L12 DNF, and clean L1→L12 win.
          - FIX3 (L10 radio rotation): pass.
          - FIX4 (L12 ran-out with coord-lock + floor): pass.
          - FIX5 (gameplay visible through cockpit): pass after tightening WIND_BOT to 0.42 to clear the dash curve peak.
          - FIX6 (warn + brief vs fuel pill): pass, no overlaps.
        Also verified: FPS 57–68, no console errors, no deprecated packages, debrief standings header now above rows, FL "—" fallback on DNF.
        Remaining LOW: brief banner briefly covers LAP/BEST LAP chips for ~3s on level entry. Transient and acceptable.
        helpers.ts extraction did not break the game loop; clean L1→L12 win still awards podium +30.

    -agent: "testing"
    -message: |
        Iteration 80 PASS. Two polish features live and verified at 844×390:
          - Debug Jump __DEV__ guard: hs-debug-next pill shows in Expo preview (DEV), hidden in production builds via `__DEV__` global.
          - Save Named Runs: writers can name any top-3 run from the debrief ("foggy morning draft" placeholder); name persists to AsyncStorage via renameRun(endedAt, …), shows italicized above the score on /salihub/high-seas leaderboard.
        Edge cases covered:
          - Name row visible on first paint (no scroll needed) on short viewports (844×390).
          - "✓ saved" pill clears on edit, reappears on next blur.
          - Slot 4+ runs don't render the name row (won't surface on top-3 hub list).
          - Empty / whitespace-only name clears the field.
          - 24-char max, trimmed.
        No regressions in iteration-77 fixes.
        Minor nit: game-over-card.tsx is 745 lines — candidate for future extraction.

    -agent: "testing"
    -message: |
        Baby Basha Germ Backyard pack (L10 Sandbox Siege + L11 Patio Jungle + L12 Lord Influenza) PASS at iteration 84.
          - L10: Mutant Flea (2 HP, hop-arc) + crumbling sandcastle mounds along the floor. 24 germs clearable in ~13-25s.
          - L11: Sneeze Cloud (dodges crosshair within 120px, 48px lateral snap) + patio scene paint (hose, picnic table with jug+apple, garden chair, grass tufts). 20 germs in ~10-20s.
          - L12: Lord Influenza boss. Shell blocks direct bashes; only Naptime Rush can damage him. During Rush, eyes dim at 1.1s intervals → all 4 dim triggers shatter for 4 damage. 3 shatters KO (HP 12→8→4→0). Boss sneezes clouds every 0.8s; clouds bias AWAY from baby to keep slower players alive.
        Also shipped:
          - __DEV__-only `bbg-debug-next` long-press pill (hidden in prod builds).
          - Raised `maxLevel` to 12 for the "bonus" slug in /salihub/[slug]/play.tsx.
          - Fixed pre-existing bash re-arm bug (floor-clamped throttle blocked re-arming on L8+).
          - Fixed pre-existing boss hit-box bug (boss sat 0.5h above bash line, now uses horizontal-only hit test).
          - Toybox Shop now scrolls so the NEXT ROOM button is reachable on 390px-tall viewports.
          - Backyard germs despawn at edges instead of wrapping.
        Remaining LOW:
          - L3/L6/L9 boss fights feel short (2.4-5.5s); horizontal-only hit test speeds kills. Writers earned them.
          - bonus-canvas.tsx is 2758 lines — split candidate.

    -agent: "testing"
    -message: |
        Iteration 87 PASS. Three polish features landed cleanly:
          - Lord Influenza homing sneeze every 10s. Writers get a red cloud + crosshair ring + "HOMING SNEEZE · dodge or clip!" brief. Max 1 life per homer (germ now despawns on hit).
          - Boss HP refreshed: L3 Dust Bunny King 6→12 HP (clear ~14s), L6 Sir Spills 8→16 HP (clear ~11s, heal loop matters).
          - Pure-helpers extraction: /src/games/bonus/helpers.ts ships 165 lines of constants + germSpeedFor/germHpFor/fluCrownColor. bonus-canvas.tsx dropped 2758 → 2716.
        Also fixed: "blip" sound name on 4 sites, borderBottomStyle TS error, L6 + L12 HP pip HUD-pill clipping.
