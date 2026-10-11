# MEE Roadmap — Templates & Monograms

_Last updated: Oct 2026 (M1)_

---

## 🧭 Architectural context (from PRD.md line 1509 + Oct 2026 user clarification)

The prior agent recommended **V5 Shape "B2"** — suite-kickoff — which
launches a second module alongside the editor (MEE Notes: freeform
canvas + PDF annotation + backlinks + search over handwritten + typed
content).

**Oct 2026 user clarification:** V5 is confirmed as **"Publisher"**
(matches the commented `publisher` slot in `tier.ts`, supersedes the
earlier "Extant" working-name). Reserved feature set:

- True pagination + page view / two-page view / print preview
- Headers / footers / sections / columns
- Footnotes / endnotes
- DOCX export (may migrate down from Carpet into V5 if V5 ships)
- Native pencil writing surface (pressure, tilt, palm rejection)
- "Anything that deserves premium-plus positioning" (owner's words)

User has **not yet chosen** between A / B1 / B2 shape; decision
deferred until V5 budget available. All current template work (M2-M5)
is designed to be **trivially movable** to a shared `@mee/templates-core`
package when / if B2 is picked, by keeping template entries fully
self-contained (no module-specific imports in the data file).

See PRD.md "v5 shape options" block for the three alternatives.

---

## 📅 Version ladder

| Version | Codename | Status | Covers added | Monograms added | Covers cumulative | Monograms cumulative |
|---|---|---|---|---|---|---|
| V1 | Blueprint ($9.99) | **Shipped** | 8 | 5 | 8 | 5 |
| V2 | Author ($19.99)   | Planned | 8 | 5 | 16 | 10 |
| V3 | Studio ($29.99)   | Planned | 8 | 5 | 24 | 15 |
| V4 | Carpet ($39.99)   | Planned | 8 | 5 | 32 | 20 |
| V5 | **Publisher** ($59.99) | Planned | 8 | 15 | 40 | 35 |
| V6 | TBD | Reserved | 10 | 5 | **50** | **40** |

Totals through V6:
- **50 covers** (8 shipped + 42 planned)
- **40 monograms** (5 shipped + 35 planned)

## 🖼️ Preview-gallery layout convention

Covers and monograms are displayed in Settings → Preview Gallery as 7×7 (49-slot) tables, one per asset type.
V1-V5 fills the 49-slot grid; V6 overflow displays as a separate row directly below the main grid.

- Covers V1-V5 = 40 covers → 40 slots filled, 9 blank-reserved → V6 overflow row shows 10 covers below the grid.
- Monograms V1-V5 = 35 monograms → 35 slots filled, 14 blank-reserved → V6 overflow row shows 5 monograms below.

Slots are numbered left-to-right, top-to-bottom (1-49), and existing entries are highlighted so the writer sees what's shipped vs. planned.

## ⚙️ Tier assignment process

1. Each new slot ships with `pending_design: true` and `min_tier: null` so it is **hidden from pickers** until designated.
2. The product owner designates each slot's `min_tier` by number in a single sweep (M5).
3. Agent applies the designations to `cover_templates_data.py` in one pass and flips `pending_design` to `false` on each.

## ✅ M1 completed

- Renamed the 5 shipped monogram motifs from `cover_resume_*` → `monogram_*` with `legacy_ids` carry-forward so pre-rename saved documents still render.
- Backend `GET /api/templates/{id}` resolves either the current id or any legacy id.
- `TemplateSummary` / `TemplateFull` Pydantic models expose `legacy_ids` so the frontend can see renames.
- Frontend `api.ts` types updated to accept the new `legacy_ids` field.

## ✅ M2 completed

- `cover_templates_generated.py` created: 8 cover archetypes + 7 monogram archetypes with 6 palettes each.
- 42 pending cover slots (ids `cover_slot_09` .. `cover_slot_50`) and 35 pending monogram slots (ids `monogram_slot_06` .. `monogram_slot_40`) procedurally generated.
- Every placeholder entry carries `pending_design: True`, `min_tier: None`, `slot: N`, `archetype`, and `palette` so the Preview Gallery can lay them out tier-by-tier.
- `TemplateSummary` extended with `slot`, `pending_design`, `archetype`, `palette` fields.
- `/api/templates` and `/api/templates-full` now hide `pending_design` entries from writer-facing pickers.
- New `/api/templates/gallery` endpoint returns the full 50-cover + 40-monogram inventory for the Settings Preview Gallery.

## ✅ M3 completed

- `/app/frontend/app/preview-gallery.tsx` — Settings → Preview Gallery screen.
- 7×7 (49-slot) grid per type with Covers / Monograms switcher.
- Shipped slots are bordered + highlighted with their tier chip (BP/AU/ST/CA).
- Pending slots render the archetype thumbnail dimmed with a "·" chip.
- V6 overflow row renders below the 7×7 grid.
- Tap any slot → modal with 300-px preview + archetype / palette metadata.
- Settings tab now links to the gallery under ABOUT.

## ✅ M4 completed

- `/app/frontend/app/feature-card.tsx` — landscape comparison grid.
- `?mode=6` renders all 6 versions (V5 Publisher, V6 TBD both marked PLANNED).
- `?mode=4` renders V1-V4 only (App Store / Play Store / website hero).
- Locks screen to landscape via `expo-screen-orientation`; shows rotate hint if device is portrait.
- Groups rows into Writing · Design · Templates · Security · I/O · V5+ sections.
- Settings tab now links to both feature cards under ABOUT.
- `TIER_BASELINE_BULLETS.blueprint` appends "Full catalog previews available in Settings → Preview Gallery" to the paywall marketing.

## 🟡 M5 remaining — owner designates tier badges

Once the owner designates each pending slot's `min_tier` (per the layout in plans.md), I apply the mapping to `cover_templates_generated.py` in a single pass, flip `pending_design: False`, and the Preview Gallery immediately shows the full ladder.

## 🔑 Designation template (fill in during M5)

Owner provides a mapping like:
```
COVERS (slot → min_tier)
 1-8:   blueprint   (shipped)
 9-16:  author
17-24:  studio
25-32:  carpet
33-40:  extant      (V5)
41-50:  v6          (V6 overflow)

MONOGRAMS (slot → min_tier)
 1-5:   blueprint   (shipped)
 6-10:  author
11-15:  studio
16-20:  carpet
21-35:  extant      (V5)
36-40:  v6          (V6 overflow)
```
_Owner may override any slot individually by number._

---

## 🎨 Final Cover + Monogram Tier Allocation (Oct 2026, M5 close-out)

### Design shift log
- Originally shipped as "Publisher" for V5. User renamed to **Extant (V5)** and
  added **Terra (V6)** as a sixth tier. Both are *reserved* — their cover and
  monogram inventory ships in the catalogue flagged `pending_design=True` so
  `/api/templates` filters them out, while `/api/templates/gallery` still
  exposes them for internal review and pre-marketing captures.

### Covers (49 generated + Resume = 50 total)
Each of the 7 themes (Book, Report, Thesis, Proposal, Newsletter, Journal,
Pitch Deck) has 7 variants (v1 original BP + v2-v7 procedurally generated).

| Variant | Tier         | Live?    |
|---------|--------------|----------|
| v1      | Blueprint    | ✅        |
| v2      | Author       | ✅        |
| v3      | Studio       | ✅        |
| v4      | Carpet       | ✅        |
| v5      | **Extant**   | 🔒 Reserved for V5 |
| v6      | **Terra**    | 🔒 Reserved for V6 |

v7 "extras" (one per theme) placed per the user's bonus matrix:

| Theme       | v7 tier    | Live?    |
|-------------|------------|----------|
| Book        | Blueprint  | ✅        |
| Thesis      | Blueprint  | ✅        |
| Journal     | Author     | ✅        |
| Pitch Deck  | Studio     | ✅        |
| Newsletter  | Carpet     | ✅        |
| Proposal    | **Extant** | 🔒        |
| Report      | **Terra**  | 🔒        |

Plus the standalone Resume → Blueprint.

**Final tier counts:**
- Blueprint: 10  (7 originals + Resume + Book v7 + Thesis v7)
- Author:     8  (7 v2 + Journal v7)
- Studio:     8  (7 v3 + Pitch v7)
- Carpet:     8  (7 v4 + Newsletter v7)
- Extant:     8  (7 v5 + Proposal v7) — reserved
- Terra:      8  (7 v6 + Report v7)   — reserved

### Monograms (35 generated + 5 originals = 40 total)
Themes in catalog order: **Botanical, Deco, Quill, Ribbon, Swoosh**.
Each with v1 original BP + v2-v8 variants.

| Variant | Tier         | Live?    |
|---------|--------------|----------|
| v1      | Blueprint    | ✅        |
| v2      | Author       | ✅        |
| v3      | Studio       | ✅        |
| v4      | Carpet       | ✅        |
| v5      | **Extant**   | 🔒 Reserved |
| v6      | **Extant**   | 🔒 Reserved |
| v7      | **Extant**   | 🔒 Reserved |
| v8      | **Terra**    | 🔒 Reserved |

**Final tier counts:**
- Blueprint: 5 · Author: 5 · Studio: 5 · Carpet: 5
- Extant: 15 (3 variants per theme × 5 themes)
- Terra: 5  (1 variant per theme × 5 themes)

### Promotion mechanics when Extant / Terra ship
To go live, flip `pending_design=True → False` in the matrix inside
`cover_templates_generated.py` for the matching variants, add `"extant"` and
`"terra"` to the valid tier set in `server.py` (`/api/trials`), and update
the `feature-card.tsx` tier columns if the pricing / name changes.
