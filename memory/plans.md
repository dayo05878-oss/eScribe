# MEE Roadmap — Templates & Monograms

_Last updated: Oct 2026 (M1)_

---

## 🧭 Architectural context (from PRD.md line 1509)

The prior agent recommended **V5 Shape "B2"** — suite-kickoff — which
launches a second module alongside the editor (MEE Notes: freeform
canvas + PDF annotation + backlinks + search over handwritten + typed
content).

User has **not yet chosen** between A / B1 / B2; decision deferred
until V5 budget available. All current template work (M2-M5) is
designed to be **trivially movable** to a shared `@mee/templates-core`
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
| V5 | **Extant** ($59.99?) | Planned | 8 | 15 | 40 | 35 |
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

## ✅ M1 completed (this iteration)

- Renamed the 5 shipped monogram motifs from `cover_resume_*` → `monogram_*` with `legacy_ids` carry-forward so pre-rename saved documents still render.
- Backend `GET /api/templates/{id}` resolves either the current id or any legacy id.
- `TemplateSummary` / `TemplateFull` Pydantic models expose `legacy_ids` so the frontend can see renames.
- Frontend `api.ts` types updated to accept the new `legacy_ids` field.

## 🚧 M2-M5 pipeline (after designations)

- **M2**: Procedurally generate 42 new cover slot HTMLs and 35 new monogram slot HTMLs (hybrid archetype × colour/variant axes), all gated to `pending_design: true` until designated.
- **M3**: Build Settings → Preview Gallery screen with the 7×7 grid, highlights for shipped entries, tier-badge chips per slot.
- **M4**: Build the two landscape feature cards:
  - **6-version comparison** (V5/V6 marked "Planned") for in-app Settings (tilt-device landscape).
  - **4-version comparison** (V1-V4 only) for App/Play Store / website — rendered as an exportable PNG via a hidden in-app route.
- **M5**: Apply the owner's slot-by-slot tier designations in a single pass; flip `pending_design: false`; verify everything shows up in pickers with correct lock chips.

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
