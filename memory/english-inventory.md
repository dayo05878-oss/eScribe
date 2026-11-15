# MEE — English Profile Inventory
_Generated November 2026. Source of truth: the English profile (default). All copy below is verbatim or paraphrased from the current codebase._

---

## 1 · Screens (routes)

Every routable file under `/app/frontend/app/`. Each row = one URL the writer can land on.

### Root-level screens
| Route | File | Header title | Purpose |
|---|---|---|---|
| `/` | `app/index.tsx` | — | Entry router — forwards to `/start`, `/eula`, or `/(tabs)` based on license + EULA state |
| `/start` | `app/start.tsx` | Start | Branded landing — About · Versions · Exit |
| `/about` | `app/about.tsx` | About | Brand & company blurb |
| `/eula` | `app/eula.tsx` | End-User License Agreement | License acceptance gate |
| `/onboarding` | `app/onboarding.tsx` | Welcome | 3-slide carousel (see §6) |
| `/versions` | `app/versions.tsx` | Versions | Tier purchases / unlocks |
| `/security` | `app/security.tsx` | Start-page lock | PIN / passcode / recovery |
| `/languages` | `app/languages/index.tsx` | Languages | 10 language profiles (new — Nov 2026) |
| `/licenses` | `app/licenses.tsx` | License, Credits, Sources | Template / font / software attributions |
| `/feature-card` | `app/feature-card.tsx` | Feature card | In-app roadmap (V1-V6 or V1-V4) |
| `/preview-gallery` | `app/preview-gallery.tsx` | Preview Gallery | Covers · Monograms full roadmap grid |
| `/cover-preview` | `app/cover-preview.tsx` | Cover preview | Single-cover preview |
| `/cover-fullpage` | `app/cover-fullpage.tsx` | Cover fullpage | Full-page cover render |
| `/cover-templates-preview` | `app/cover-templates-preview.tsx` | Cover templates preview | Grid of cover templates |

### Tab bar screens (`app/(tabs)/`)
| Tab | File | Title | Purpose |
|---|---|---|---|
| Home | `index.tsx` | Home | Recent docs + launcher |
| Documents | `documents.tsx` | Documents | Document list + folders |
| Environment | `environment.tsx` | Environment | Theme + background + appearance |
| Fonts | `fonts.tsx` | Fonts | Custom-font manager + defaults |
| Covers | `cover-options.tsx` | Covers | Cover Studio picker + user presets |
| Settings | `settings.tsx` | Settings | Plan · Security · Languages · About |

### Editor + games
| Route | File | Header title | Purpose |
|---|---|---|---|
| `/editor/[id]` | `app/editor/[id].tsx` | (document title) | Rich text editor surface |
| `/salihub` | `app/salihub/index.tsx` | SALIHUB | 7-game pie-wheel landing |
| `/salihub/[slug]` | `app/salihub/[slug]/index.tsx` | (game title) | Per-game start screen |
| `/salihub/[slug]/play` | `app/salihub/[slug]/play.tsx` | (game title) · play | Game play surface |

**Total: 19 routable screens + 5 tab screens.**

---

## 2 · Tab bar

| Tab # | Label | Icon | Badge | Target |
|---|---|---|---|---|
| 1 | Documents | file | — | `/(tabs)/documents` |
| 2 | Environment | sun | 1 | `/(tabs)/environment` |
| 3 | Fonts | type | 3 | `/(tabs)/fonts` |
| 4 | Covers | image | 4 | `/(tabs)/cover-options` |
| 5 | Home | home | — | `/(tabs)/index` |
| 6 | Settings | settings | — | `/(tabs)/settings` |

---

## 3 · Editor commands & markers

The Rich Text Editor accepts two in-document command types that render as pill tokens so the writer sees exactly where each command anchors.

### 3.1 Rotation markers
| Mode | Label | Slash form |
|---|---|---|
| `lock-landscape` | ↻ Landscape lock | `/rotate-lock` (landscape) |
| `lock-portrait` | ↺ Portrait lock | `/rotate-lock` (portrait) |
| `unlock` | ⇌ Rotate unlock | `/rotate-unlock` |

### 3.2 Page-number styles
| Code | Label |
|---|---|
| `1` | 1, 2, 3… |
| `i` | i, ii, iii… |
| `I` | I, II, III… |
| `a` | a, b, c… |
| `A` | A, B, C… |

### 3.3 Page-number commands
| Command | Label |
|---|---|
| `sequential` | Go sequential |
| `suppress` | Suppress |
| `change-to` | Change to |
| `start-at` | Start at |

### 3.4 Slash-command parser
Writable forms the parser rewrites into pills:
- `/rotate-lock`
- `/rotate-unlock`
- `/pgnum <command> [value]`

---

## 4 · Storage keys (persisted state)

Every AsyncStorage key the app writes to. Versioned keys use `.vN` so a schema change can migrate.

| Key | Owner | Purpose |
|---|---|---|
| `mee.user_templates.v1` | user-templates.ts | Saved starter templates |
| `mee.language.v1` | language-profiles.ts | Active language profile id |
| `mee.updateReady.v1` | updates-store.ts | OTA bundle download flag |
| `salihub.picks.v1` | salihub-picks.ts | Permanent game slot picks |
| `salihub.forgiveness.v1` | forgiveness.ts | Global forgiveness mode |
| `writer.brand_kit` | brand-kit.ts | Logo / brand assets |
| `writer.custom_fonts` | custom-fonts.ts | Custom-font manifest |
| `writer.cover_presets` | cover-presets.ts | User-saved cover looks |
| `handwriting.snippets.v1` | handwriting-snippets.ts | Saved pen snippets |
| `mee.sec.mode` | security.ts | Start-page lock mode |
| `mee.space.scores.v1` | games/space/highscores.ts | Space high scores |
| `mee.air.scores.v1` | games/air/highscores.ts | Air high scores |
| `mee.land.scores.v1` | games/land/highscores.ts | Land high scores |
| `mee.land.ghost.v1` | games/land/ghost.ts | Land ghost-car data |
| `mee.high-seas.scores.v1` (via STORAGE_KEY) | games/high-seas/highscores.ts | High Seas scores |
| `mee.underwater.scores.v1` | games/underwater/highscores.ts | Underwater scores |
| `mee.innards.scores.v1` | games/innards/highscores.ts | Innards scores |
| `mee.bonus.scores.v1` | games/bonus/highscores.ts | BabyBashaGerm scores |
| `mee.throttle-brief.<slug>` | games/common/throttle-floor-brief.tsx | Per-game pre-dive brief dismissed |

**Total: 19 storage keys.**

---

## 5 · Tiers (app levels)

| Rank | Key | Label | Version tag | Notes |
|---|---|---|---|---|
| 0 | `blueprint` | Blueprint | v1.00 | Entry paid tier — $9.99 |
| 1 | `author` | Author | v2.00 | +1 SALIHUB slot |
| 2 | `studio` | Studio | v3.00 | +1 SALIHUB slot |
| 3 | `carpet` | Carpet | v4.00 | +1 SALIHUB slot |
| — | `extant` | Extant | v5.00 | Reserved — $59.99 (not shipped) |

`BASELINE_TIER` = `blueprint`.
`PAID_TIERS` = everything above baseline.

---

## 6 · Onboarding slides

Three-slide carousel on `/onboarding`.

| # | Title |
|---|---|
| 1 | A quiet writing app that respects your files |
| 2 | 7 templates + 10 covers to spark you |
| 3 | Grow into the tier that fits |

---

## 7 · Document templates (`backend/templates_data.py`)

**Categories (4):**
- Agility & Plans
- Business & Office
- Career & HR
- Data & Forms

**Templates (19):**

| Id | Name | Category |
|---|---|---|
| `freestyle` | Freestyle Document | Agility & Plans |
| `agenda` | Meeting Agenda | Agility & Plans |
| `calendar_dw` | Daily & Weekly Task Planner | Agility & Plans |
| `meal_planner` | Daily / Weekly Meal Planner | Agility & Plans |
| `project_risk_register` | Project Risk Register | Agility & Plans |
| `crisis_checklist` | Corporate Crisis Management: A Checklist | Agility & Plans |
| `project_org` | Project Organization, Provisioning, and Sequencing Checklist | Agility & Plans |
| `memo` | Memo | Business & Office |
| `meeting_minutes` | Meeting Minutes | Business & Office |
| `purchase_order` | Order Form / Purchase Order *(alternate)* | Business & Office |
| `business_case` | Business Case with Executive Summary | Business & Office |
| `community_policy` | Online Community Code of Conduct | Business & Office |
| `board_resolution` | Board Resolution | Business & Office |
| `resume` | Resume | Career & HR |
| `cover_letter` | Cover Letter | Career & HR |
| `timesheet` | Time Sheet *(alternate)* | Career & HR |
| `behavioural` | Behavioural Interview Questions | Career & HR |
| `hr_checklist` | Employee Onboarding Checklist | Career & HR |
| `grant` | Grant or Funding Application | Data & Forms |

---

## 8 · Cover templates (`backend/cover_templates_data.py`)

### 8.1 Covers (8 hand-authored, Blueprint tier)
| Id | Name | Description |
|---|---|---|
| `cover_book` | Book | Classic novel title page — big italic serif, thin rule, author, publisher mark |
| `cover_report` | Report | Corporate title page — mark, kicker, big title, prepared-for / by rows |
| `cover_resume` | Résumé | Name-first hero cover with a right-hand contact strip |
| `cover_thesis` | Thesis | Formal dissertation cover — university, dept, title, degree, date |
| `cover_proposal` | Proposal | Agency-grade proposal cover with a left colour band |
| `cover_newsletter` | Newsletter | Masthead cover with issue tag, big italic hero and 2-column teaser strip |
| `cover_journal` | Journal | Refined academic journal cover — kicker, volume, elegant serif hero |
| `cover_pitch` | Pitch Deck | Dark modern startup pitch cover with logo, eyebrow and bold title |

### 8.2 Monograms (5 decoration-only motifs)
| Id | Name | Description |
|---|---|---|
| `monogram_quill` | Monogram · Quill | Single quill-line swirl in the bottom-left |
| `monogram_swoosh` | Monogram · Swoosh | Ribbony curves hugging the top and bottom edges |
| `monogram_ribbon` | Monogram · Ribbon | Undulating vertical ribbon on the left margin |
| `monogram_deco` | Monogram · Deco | Art-Deco arc fans at top and bottom |
| `monogram_botanical` | Monogram · Botanical | Soft leafy curls in opposite corners |

### 8.3 Procedurally generated variants (`cover_templates_generated.py`)
- **49 cover variants** (7 themes × 7 layouts) — hidden until owner designates each.
- **40 monogram variants** (5 themes × 8 placements) — hidden until designated.
- All carry `pending_design=True`, `min_tier=None`; they only surface in the Preview Gallery for now.

### 8.4 Cover Studio palettes & fonts (user-overridable)
Named palettes include: **Ink & Fire**, **Cobalt & Mustard**, **Oxblood & Rose**, **Emerald & Brass**, **Chalk & Magma**, **Peacock & Coral**, **Noir & Chalk** (and more — see `cover-customize.ts`).

---

## 9 · Language profiles (`src/lib/language-profiles.ts`)

10 slots — 8 live + 2 reserved.

| # | Id | Name | Endonym | Status | Slated tier | Script | Keyboard |
|---|---|---|---|---|---|---|---|
| 1 | `en` | English | English | Live | Blueprint · v1.00 | Latin | Default |
| 2 | `es` | Spanish | Español | Live | Author · v2.00 | Latin | Default |
| 3 | `fr` | French | Français | Live | Author · v2.00 | Latin | Default |
| 4 | `de` | German | Deutsch | Live | Carpet · v4.00 | Latin | Default |
| 5 | `pt` | Portuguese | Português | Live | Author · v2.00 | Latin | Default |
| 6 | `ru` | Russian | Русский | Live | Studio · v3.00 | Cyrillic | Special |
| 7 | `hi` | Hindi | हिन्दी | Live | Studio · v3.00 | Devanagari | Special |
| 8 | `zh` | Chinese | 中文 | Live | Carpet · v4.00 | Han | Special |
| 9 | `__A` | Reserved A | — | Blank | Carpet · v4.00 | — | — |
| 10 | `__B` | Reserved B | — | Blank | Carpet · v4.00 | — | — |

**Keyboard detection:** Russian / Hindi / Chinese cards show amber "Special keyboard" when the OS locale list doesn't include a matching keyboard, and flip to green "Keyboard ready" when it does.

---

## 10 · SALIHUB games (`src/games/registry.ts`)

7 games, one per letter.

| Letter | Slug | Title | Tagline |
|---|---|---|---|
| S | `space` | Space | Low-stakes orbital dodging |
| A | `air` | Air | Single-seat jet, nine levels |
| L | `land` | Land | Pen-sketch landspeed F1 |
| I | `innards` | Innards | A game of survival through daring acrobatics, airborne threats, and technical issues |
| H | `high-seas` | High Seas | Pirate-flavoured sailing run |
| U | `underwater` | Underwater | Deep-current dive game |
| B | `bonus` | Baby Basha Germ | Toddler defends the house from household germs |

---

## 11 · Notices & prominent descriptions

Verbatim or near-verbatim copy a writer encounters.

### 11.1 Settings cards
- **Plan section:** "Restore purchases · Re-sync a previous MEE receipt from the App Store or Google Play — free to tap, safe on any device."
- **Start-page lock:** "PIN / passcode with hint · auto-lock · device recovery"
- **Languages:** "10 profiles · 8 live offline dictionaries · 2 reserved"
- **Preview Gallery:** "Covers · Monograms — full roadmap grid (shipped + planned)"
- **Feature card · V1-V6:** "In-app roadmap · tilt sideways to read full grid"
- **Feature card · V1-V4:** "App Store / Play Store / website hero"
- **License, Credits, Sources:** "Template, Font, & Software attributions"

### 11.2 SALIHUB screen copy
- Eyebrow: `DOWNTIME · DOODLES`
- Title: `Seven games, one per letter`
- Subtitle: `A pocket of low-stakes play for the gaps between paragraphs. Pick the doodles that speak to you — browse the summaries or let the wheel decide.`
- Rules card header: `HOW PICKS WORK`
- Rules rows: `2 at V.1 Blueprint`, `+1 at Author`, `+1 at Studio`, `+1 at Carpet`
- Rules foot: `Every pick is permanent — you can't swap a doodle out once a slot is filled.`
- Rules foot 2: `Two ways to pick: tap a slice to read its summary, or spin the wheel to let fate pick for you.`
- Spin button idle: `Spin to pick a game` / `Spin again for another`
- Spin result eyebrow: `THE WHEEL LANDED ON`
- Lucky streak chip: `Lucky streak · N pass(es)`
- Ticker header: `YOU PASSED ON`

### 11.3 Languages screen copy
- Eyebrow: `SETUP · LANGUAGES`
- Title: `Pick the language you write in`
- Subtitle: `Ten language profiles — eight live and two reserved for future languages. Picking a live profile loads its offline dictionary so MEE spellchecks your writing in that language. Everything runs on-device; nothing is sent anywhere.`
- Active banner eyebrow: `ACTIVE PROFILE`
- Active banner hint: `Spellcheck is loading this language's dictionary for every scan.`
- Empty banner: `No profile active yet. Pick one below to set your spellcheck language.`
- Blank body: `Reserved for a future language. Once a dictionary lands here, this slot promotes to a live profile automatically.`

### 11.4 Alerts (97 total `Alert.alert()` call sites)
Representative set:
| Screen | Title |
|---|---|
| versions | Purchase failed · Unlocked |
| editor | Print failed · Save As failed · Title required · Delete failed · Template imported · Cover title required · Cover added · Nothing to replace · Replaced · Import failed |
| feature-card | Can't share the card · Can't share the PDF |
| documents | Couldn't share |
| cover-options | Delete preset |
| security | Couldn't back up · Couldn't restore · Couldn't save |
| licenses | Copied |
| home | Could not launch |
| snippet-composer | Snippet is empty · Could not create image |
| save-as-template-sheet | Couldn't save |
| logo-picker-modal | Logo |
| version-history-modal | Restore failed |
| rename-document-sheet | Give it a name · Too long · Couldn't rename |
| import-sheet | Import failed · Logo import failed · Photo import failed |

### 11.5 EULA
Full text lives in `src/lib/eula.ts`. Key points mentioned in the file:
- Dictionaries ship bundled and remain subject to their upstream licences (LGPL, …)
- Cloud sync was retired in the September 2026 offline-first cleanup
- Trial banner retired June 2026

---

## 12 · User-generated template stores

These stores hold writer-authored content, not predefined entries.

### 12.1 User templates (`src/lib/user-templates.ts`)
- Writers save any doc as a `UserTemplate` with: `id`, `name`, `description`, `html`, `text`, `category`, `createdAt`, `wordCount`.
- Can be imported from local `.txt` / `.md` / `.rtf` / `.html` via `expo-document-picker`.
- Persists in `mee.user_templates.v1`.
- Editor Alert on successful save: `Template imported`.

### 12.2 Cover presets (`src/lib/cover-presets.ts`)
- Named snapshots of a `CoverConfig` scoped to a specific Cover Option.
- Fields: `id`, `name` (max 60 chars, default "Untitled preset"), `coverId`, `config`, `createdAt`.
- Store bounded to 40 entries.
- Persists in `writer.cover_presets`.

### 12.3 Handwriting snippets
- Saved pen-mark snippets available in the snippet composer / editor.
- Persists in `handwriting.snippets.v1`.

---

## 13 · Component inventory (top of mind)

Key UI components the writer sees across screens:
- `AppHeader`
- `AppScrollView`
- `BootSplash`
- `ErrorBoundary`
- `NavHistoryTracker`
- `Paywall`
- `ForgivenessToggle`
- `ConfettiBurst` (new — SALIHUB lock-in celebration)
- Editor modals: `logo-picker-modal`, `version-history-modal`, `import-sheet`, `rename-document-sheet`, `save-as-template-sheet`, `snippet-composer`, `templates-picker`

---

## 14 · Files-of-reference

Root files that define the English surface area — edit here, every screen downstream updates.
- `/app/frontend/src/games/registry.ts` — SALIHUB game registry
- `/app/frontend/src/lib/language-profiles.ts` — 10 language profiles
- `/app/frontend/src/lib/tier.ts` — tier enum + ranking
- `/app/frontend/src/lib/editor-commands.ts` — rotation + page-number markers
- `/app/frontend/src/lib/user-templates.ts` — writer-saved templates
- `/app/frontend/src/lib/cover-presets.ts` — writer-saved cover looks
- `/app/backend/templates_data.py` — 19 built-in document templates
- `/app/backend/cover_templates_data.py` — 8 covers + 5 monograms (hand-authored)
- `/app/backend/cover_templates_generated.py` — 49 cover + 40 monogram variants (pending designation)

---

## 15 · Totals snapshot

| Thing | Count |
|---|---|
| Routable screens | 19 |
| Tabs | 6 |
| Editor command types | 2 (rotation, page number) |
| Rotation modes | 3 |
| Page-number styles | 5 |
| Page-number commands | 4 |
| AsyncStorage keys | 19 |
| App tiers (shipped) | 4 + 1 reserved |
| Onboarding slides | 3 |
| Document templates | 19 |
| Document template categories | 4 |
| Cover templates (hand-authored) | 8 covers + 5 monograms = 13 |
| Cover variants (procedural, pending designation) | 49 + 40 = 89 |
| Language profiles | 10 (8 live + 2 reserved) |
| SALIHUB games | 7 |
| Alert dialogs | 97 call sites |
