# SALIHUB — Product Requirements (rolling)

## Land (racing game) — Elite Tier (L10, L11, L12)
- L10 "Blind": 21-lap sprint, no mirrors, spatial audio + proximity arc. DONE.
- L11 "The Grudge": 3-lap duel vs persistent rival that mimics overtakes; damage model (0.25/0.5/1.0 tier cracks + smoke); DNF at full damage.
- L12 "The Championship": 8-lap finale, reconfigured track, F1 points (25-18-15-12-10-8-6-4-2-1), pit stop with tire choice (SOFT/MEDIUM/HARD/WET), weather (60% dry / 40% wet), live standings overlay, final standings table on debrief, confetti on championship win.

### Iter 67 (this pass) — bug fixes + polish
- L11 damage smoke now appears at 2nd hit (threshold 0.5).
- L11 Grudge dive geometry tightened (offset 0.03, y target 0.70) — actually connects.
- L11→L12 scoring: captures Grudge damage BEFORE ref reset, so points reflect damage.
- L12 debrief LAPS stat uses segmentFinalLap(level) (shows X/8, X/3, X/21 correctly).
- L12 debrief shows FINAL STANDINGS table (sorted by points, tiebreak L12→L10 pos, player highlighted).
- Confetti burst when player wins championship.
- Champion-pick now uses standings() so tie-break matches the standings table.
- Standings block is pinned near the top of the card so it's visible without scrolling on landscape.
- `#` column of standings has proper spacing from DRIVER name.

### Backlog
- P1: V5 "Publisher" tier — true pagination + page view / two-page view / print preview.
- P1: Headers / footers / sections / columns.
- P1: Footnotes / endnotes.
- P2: DOCX export.
- P2: Native pencil writing surface (pressure, tilt, palm rejection).
- P2: Planner "Path B" (real backend planner_items model).

### Tech stack notes
- expo-audio (spatial engine audio for L10 Blind).
- react-native-reanimated 4.7.1, react-native-svg 15.16.0.
- Confetti uses the stock RN Animated API (no new deps).
