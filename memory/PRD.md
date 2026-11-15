# My eScribe Engine (MEE) — PRD

## Vision
A distraction-free mobile word processor with only open-source, freely
redistributable fonts. Answers the "are these fonts IP-safe?" question
inside the product and delivers a full non-proprietary writing tool
that exports to any mainstream word processor without an intermediary.

## Editions (one-time payments, mobile only) — renamed Sept 2026

| Edition | Product ID | Price | Positioning |
|---|---|---|---|
| **Blueprint** (v1.00) | `my_escribe_engine_blueprint` | $9.99 | English writer's kit — solo, offline, no lock |
| **Author** (v2.00) | `my_escribe_engine_author` | $19.99 | +Fr/Es/Pt spellcheck, app lock, user templates |
| **Studio** (v3.00) | `my_escribe_engine_studio` | $29.99 | +Ru/Hi spellcheck, cloud sync, 3 more themes, .docx import, **raw handwriting → text** |
| **Carpet** (v4.00) | `my_escribe_engine_carpet` | $39.99 | +De/Zh (Mandarin) spellcheck, auto-lock, **polished handwriting (candidate picker + cleanup)**, custom fonts |

Every paid tier includes everything below it (hierarchical entitlements
via RevenueCat: `blueprint_access` ⊂ `author_access` ⊂ `studio_access` ⊂
`carpet_access`).

Every user gets **one 10-day free trial** of the next tier above their
current one (client-side gate; not a RevenueCat trial). Blueprint itself
also has a 10-day trial via first-launch auto-start.

## Feature matrix (see `src/lib/entitlements.ts`)

### Basic — $9.99 (v1.00 baseline)
- 29 curated open-source fonts + license badges
- Rich editor (B/I/U/S, H1-3, lists, quote, align L/C/R/J, undo/redo)
- Paper reading theme + custom font size & spacing (universal)
- Local documents (offline) + local autosave
- Export: PDF, HTML, TXT · Import: Markdown, .txt
- Snippet share (4 built-in styles, no saved presets)
- English offline spellcheck
- 5 templates (Freestyle Document, Meeting Agenda, Memo, Resume, Grant/Funding Application)
- 8 Cover Templates (customisable colours/fonts/text/orientation)
- Documents multi-select + bulk share/delete, live search
- Startup Splash + Start page (Recents) + EULA gate + EULA export
- OTA check + Update-ready badge
- Insert photo (figure / cover / logo) + polaroid frames + Cover Art Studio
- Padlock chip + iOS Minimise
- **Licenses & Credits** screen with copy-to-clipboard attribution
- Web preview / light-edit fallback (contentEditable) for docs opened in a browser

### Studio — $19.99 unlocks
- Spellcheck **+French, Spanish, Portuguese**
- **Blue + Dark mode** themes (Phase 2)
- **App lock**: PIN / alphanumeric passcode + Biometric recovery + Hint + 5-try/15-min lockout
- Sepia reading theme
- Tables in the editor
- RTF import & export
- Expanded fonts (44 total)
- Multilingual UI (7 locales)
- **User Templates library** — Save-as-template + Import-as-template (Phase 2)
- Studio-tier bundled templates (Daily & Weekly Calendar, Meeting Minutes, Cover Letter, Project Management)

### Plus — $29.99 unlocks
- Spellcheck **+Russian, Hindi** (Phase 2)
- **Yellow + Green + Red** themes (Phase 2)
- Focus reading theme
- Distraction Timer + streaks
- Snippet Presets (unlimited saves)
- **Backup Recovery Code** (16-char, one-time)
- **Device-local Cover Presets**
- Cloud Sync + Google Sign-in (docs follow user)
- .docx import
- 90-day version history (Phase 2)
- 300 dpi print-ready PDF (planned)
- **AI writing assist** (Phase 2)
- Plus-tier bundled templates (Meal & Task Planner, Executive Summary, Behavioural Questionnaire, Project Risk Register)

### Premium — $39.99 unlocks
- Spellcheck **+German, Chinese** (Phase 2)
- **Indigo + Violet + Black-and-White** themes (Phase 2)
- **Auto-lock on inactivity** (10 / 20 / 30 min)
- **Locked Recents preview mask**
- **Cover Preset backup / restore** (JSON export/import via share sheet + document picker)
- Custom-font upload (BYO licensed fonts) (planned)
- 120-day version history (Phase 2)
- .docx / .odt export (planned)
- **Handwriting-to-text** via stylus (Phase 2)
- Advanced snippet exports — story format, animated GIF (planned)
- Premium-tier bundled templates (Generic Checklist, Board Resolution, HR Onboarding, Time Sheet, Purchase Order)

## Purchases

Real purchases go through **Emergent-managed RevenueCat** (Apple IAP /
Google Play Billing). Playbook was followed for entitlement structure
and hierarchical mapping.

- `src/lib/iap.ts` — thin wrapper around `Purchases.*`. In dev preview
  / Expo Go / web it falls back to `AsyncStorage` so the paywall,
  feature-locks, tier badges and trial gate can all be tested end-to-end
  in the browser. Swap the two `TODO: real RevenueCat` blocks to go live.
- `src/lib/entitlements.ts` — single source of truth for
  feature → minimum tier mapping, `useEntitlements()` hook, and the
  effective-tier calculation (paid ∨ trial).
- `src/components/paywall.tsx` — the modal shown from every locked
  feature and from the Settings "Upgrade" row.

## Licenses & Credits

- Full screen at `/licenses` (linked from Settings → About).
- Fonts grouped by license (OFL, Apache 2.0, Ubuntu, MIT, Public
  Domain) with per-license modal + link to full license text.
- Software libraries section (all bundled MIT / Apache-2.0 packages).
- Copy icon puts a ready-to-publish attribution block on the clipboard.
- The in-Fonts-tab license modal (opened from license badges) now also
  offers a "See all licenses" jump so the discovery path is preserved.

## Auth (Plus tier and above)

Emergent Google Sign-in per the auth playbook. Backend endpoints:
`POST /api/auth/session`, `GET /api/auth/me`, `POST /api/auth/logout`.
Documents are user-scoped when authenticated; anonymous documents remain
device-local and are unaffected by sign-in.

## Test credentials
Kept in `/app/memory/test_credentials.md` — no password credentials for
Google Auth flows, plus backend curl checks for the paywall/auth surfaces.

## Landscape / Tablet Layout

- `app.json` `orientation` is `default` — phones can rotate; iOS
  `supportsTablet: true` remains.
- Templates picker uses a 2-column grid when window width ≥ 720 px
  (tablet or landscape), single column otherwise.
- All template rows use flex-wrap for names, no `numberOfLines` clip.

## Template Version Tags

- Tier → version map:
  - free → v1.00 (4 templates)
  - studio → v2.00 (+4 templates)
  - plus → v3.00 (+4 templates)
  - premium → v4.00 (+4 templates)
- Templates picker: version chip next to every template with tier hint;
  info button opens an Alert with "Available in vX.YY — Tier" plus the
  full description and an upgrade CTA if the template is locked.
- Paywall:
  - Baseline card "Included in v1.00 · Free" lists the 4 free templates.
  - Each paid tier card shows a "NEW TEMPLATES IN vX.YY" section listing
    the 4 templates that tier adds, plus a "Requires upgrade" hint when
    the tier isn't owned.
  - Tier headings now include a version chip.

## Session update — 2026-06 refinements

### Templates
- Split `timesheet_order` into two premium templates: `timesheet` (weekly
  hours) and `order_form` (purchase order). Total templates: 17.
- Paywall Premium (v4.00) card now lists 5 templates.
- Templates picker has a search box (name/category/tier) with empty state.

### Layout
- Documents list uses 2 columns when window ≥ 720 px.
- Editor content wraps in a max-width 820 px "paper" that centers on
  landscape / tablet; toolbar stays full width.

### Payments (real RevenueCat wired, mock fallback)
- `src/lib/iap.mock.ts` — original mock, unchanged interface.
- `src/lib/iap.ts` — dispatcher: dynamic import of
  `react-native-purchases` on native builds when
  `EXPO_PUBLIC_RC_IOS_KEY` / `EXPO_PUBLIC_RC_ANDROID_KEY` are set;
  falls back to mock otherwise (web / Expo Go / missing keys).
- Entitlement map: author_access / studio_access / carpet_access.
- Product IDs: my_easy_editor_studio / _plus / _premium.
- Trials remain server-side via `/api/trials/*`.
- `_layout.tsx` calls `initIAP()` once on mount.
- `expo-dev-client` added; keys must be set before running EAS build.

### Production checklist for user
1. Create products in App Store Connect + Google Play Console with the
   three product IDs above (non-consumable, matching prices).
2. Configure RevenueCat: import products, create entitlements
   `author_access` / `studio_access` / `carpet_access`, and a `default`
   offering containing all three packages.
3. Paste the platform-specific public SDK keys into `frontend/.env`
   as `EXPO_PUBLIC_RC_IOS_KEY` and `EXPO_PUBLIC_RC_ANDROID_KEY`.
4. Publish + generate iOS and Android builds from the Emergent
   dashboard. Purchases will not work in Expo Go / web preview.

## Iteration 8 — Wizard navigation restructure

### New tab layout
- Bottom tabs: **Documents (1) · Environment (2) · Fonts (3) · Settings**
- Every tab shows a step-number badge on its icon.
- Documents / Environment / Fonts also render a **WizardBanner**
  ("1 › 2 › 3 › Go") at the top with the current step highlighted.

### Documents tab (step 1)
- RECENT strip: top 3 documents as quick-open rows.
- "Start from a template · <Tier> Edition" strip: Freestyle Document
  plus every template unlocked at the user's tier. Locked templates are
  hidden in an "N more templates — Unlock with an upgrade" dashed card
  linking to the paywall.
- Big orange **Go/Launch (4)** FAB replaces the old + and templates FABs.
  Tapping Go creates a document from the currently-selected template
  using the writer-prefs font family + size, then opens the editor.
- ALL DOCUMENTS section holds docs older than the top 3.

### Environment tab (step 2)
- Cloud Sync (Beta) — Google sign-in, gated Advanced+.
- Appearance — background swatch picker (cream / white / grey / off-white).
- Both moved out of Settings.

### Fonts tab (step 3)
- New DEFAULT FONT SIZE chip row (10–32 pt in 12 preset steps).
- New DEFAULT PAGE SIZE chip row (A4 / Letter / Legal / A5).
  Locale-aware default: Letter for US/CA/MX/CL/CO/CR/GT/NI/PA/PH/VE/DO,
  A4 elsewhere (via `expo-localization`).
- Font list split: unlocked fonts first, locked fonts at the bottom
  with a dashed **Upsell footer** ("N more fonts in higher tiers").
- Long-press a font → row switches to preview mode with a "PREVIEW ·
  tap to apply" marker. Single tap always applies immediately.

### Settings tab
- Big **Upgrade Your Editor** orange hero card at top (paywall entry).
- PLAN → Restore purchases + Dev reset (dev only).
- ABOUT → Licenses & Credits + app metadata.

### Editor
- Web toolbar switches to a **horizontal ScrollView** on width ≥ 640 px
  so every formatting button sits on one row (landscape / tablet).
- Margin-guide overlays now use `style.pointerEvents` (RN-web compliant).

### Shared state
- `src/lib/writer-prefs.tsx` — new context storing fontFamily,
  fontSize, pageSize (locale-detected default), and templateId. All
  four wizard tabs read/write through this so the Go button gets a
  consistent snapshot.

### Templates picker
- Category filter chips row: All / Agility & Plans / Business & Office
  / Career & HR / Data & Forms.

## Iteration 9 — Rebrand + Home hub restructure

### Rebrand
- App name changed to **My eScribe Engine** (acronym MEE unchanged) —
  older "My Easy Editor" strings replaced across all source + PRD +
  templates. IAP product IDs (`my_easy_editor_studio`, `_plus`,
  `_premium`) intentionally left alone; those are store SKUs that
  should be renamed at App Store Connect / Play Console setup time.

### App-wide header
- New `src/components/app-header.tsx` replaces the WizardBanner on
  every tab. Shows brand text left, MEE zebra logo center, `Ver. X.YY`
  right (version tracks paid tier: Free=1.00, Studio=2.00, Plus=3.00,
  Premium=4.00). testIDs: `app-header`, `app-header-version`.

### New Home hub (H)
- New tab **Home** with badge "H" sits between Fonts (3) and Settings
  in the bottom bar.
- Home is registered as `index.tsx` so cold-starting the app on `/`
  opens the Home hub directly (URL-based routing on web).
- Home shows a simple top-down list of the templates unlocked at the
  user's current tier — Free shows exactly 5 rows (Freestyle,
  Agenda, Memo, Resume, Grant).
- Big orange "Go" (step 4) button bottom-right creates a document
  from the selected template using the writer-prefs font, size and
  page then routes to /editor/<id>.
- Footer "N templates parked" hint routes to the paywall.

### Documents tab (1) — browse view
- Now lives at `/documents` (`documents.tsx`).
- Filter chip row: **All / Recent (last 7 days) / Saved / Parked**.
- Parked filter surfaces higher-tier templates as list rows; tap opens
  paywall.
- Empty state has a "Go to Home" button that jumps to `/`.

## Iteration 10 — Real MEE logo + version bump celebration

### Real MEE logo
- User-provided artwork saved to `assets/images/mee-logo.jpg`.
- `AppHeader` renders it via `<Image resizeMode="contain" />`,
  110×28 px in the header centre.
- Same asset copied to `assets/images/splash-mee.jpg` and wired into
  the expo-splash-screen plugin config in `app.json`
  (backgroundColor `#FBF6E9`, contain, imageWidth 260).
- Native builds will now show the MEE stripe logo on the cold-start
  splash instead of the old placeholder.

### Version bump celebration on upgrade
- `AppHeader` tracks the previous tier rank via a ref; when the new
  tier rank exceeds the old one, it runs a 1.6 s animation:
  scale-up 1×→1.35×, background flash to brand primary + text
  swap to `onBrandPrimary`, followed by a spring settle back and a
  transient 🎉 confetti glyph in the top-right corner.
- Because `useEntitlements` subscribes to `iap.onChange`, the flash
  triggers automatically on any RC purchase (mock or real) that
  resolves to a higher tier.
- testIDs: `app-header-version-chip`, `app-header-version`.

## Iteration 11 — Editor polish + writer-prefs additions

### Editor
- Web + native toolbars now include **indent (`»`) and outdent (`«`)**
  buttons alongside the existing bold/italic/underline/strikethrough,
  H1–H3, bullet/ordered list, blockquote, alignment, table, undo/redo
  buttons.
- Copy/paste continues to use the OS-level clipboard (long-press or
  keyboard shortcut inside the WebView editor) — no explicit buttons
  needed on either platform.

### Freestyle template
- Now ships a completely empty HTML body — nothing on it.
- Description updated to "Blank page — nothing on it. Start typing."

### Writer preferences (`src/lib/writer-prefs.tsx`)
- New `lineSpacing` field (0.5 → 5.0 in 0.5 increments). Persists to
  storage. Default 1.5.
- New `repeatTitle` field (bool). Persists to storage. Default off.
- Both surfaced on the Environment tab:
  - LINE SPACING horizontal chip row (`spacing-chip-<n>`).
  - PAGE BEHAVIOUR card with "Repeat title on every page" Switch
    (`env-repeat-title-toggle`).
- Print flow (`onPrint` in editor) now honours both:
  - Applies `@page { size: <A4|Letter|Legal|A5>; margin: 24mm }`.
  - `body { line-height: <lineSpacing> }`.
  - When `repeatTitle` is on, adds `@page @top-center` with the
    sanitised document title so it repeats on every printed page.
- Editor CSS also picks up `lineSpacing` — both the initial `contentCSSText`
  and the injected reading-theme stylesheet include the current value,
  so changing it in Environment applies live on the next reading-theme
  refresh.

### Home tab copy
- Eyebrow now reads "MY ESCRIBE ENGINE · BLUEPRINT" (or Author / Studio
  / Premium). The word "Edition" was dropped everywhere.
- Free tier's display name changed from "My eScribe Engine" to "Basic"
  in `iap.mock.ts` for cleaner UI copy.
- Template list is lettered **a, b, c, d, e** (was numbered 1–5).
- Subtitle: "5 templates at your tier. Tap one, then follow the 2, 3,
  4 steps to Go."

## Iteration 12 — Trial + copyright + editor extras

### Trial length
- Server + client shortened from 10 → **7 days**.

### AppHeader
- Added back-arrow icon on the far left of every tab header. Shows an
  arrow when `navigation.canGoBack()` returns true, otherwise a home
  icon that routes to `/`. testID `app-header-back`.

### Settings copyright
- Added a centred `© 2026 GCA · www.gcazone.com` block at the bottom
  of the Settings scroll view. Tapping the URL opens the link via
  `Linking.openURL`. testID `setting-gca-link`.

### Export / Print / Share gating
- `canExportOrPrint()` in the editor blocks Print + every Export
  format (PDF/HTML/RTF/TXT) when the document is unsaved, still
  titled `Untitled document`, or has fewer than 4 characters of
  plain content. A native Alert explains why and points the user
  to name and save first.

### New editor menu items
- **Create Cover** — opens a modal (`editor-cover-sheet`) with title
  / subtitle / author fields, then inserts a centred cover HTML
  section at the top of the document with `page-break-after: always`.
- **Import Template** — opens a native document picker filtered to
  `.html`, `.md`, `.txt`. `.md` is roughly converted to HTML on the
  client; `.html` grabs the `<body>` content only; `.txt` becomes
  paragraphs. Replaces the current editor content.
- **Insert Page Numbers** — added as a global toggle in Environment
  (PAGE BEHAVIOUR card, testID `env-page-numbers-toggle`). Injects
  `@page @bottom-center { content: "Page X of Y" }` into the Print
  CSS so exported PDFs and printouts show page counters.

### Cover fonts / mockups (answered)
- Documentation snippet noted in `/app/memory/PRD.md` and shared in
  the user reply. Sources: Google Fonts (already integrated),
  Font Squirrel, Fontesk, Open Foundry, Velvetyne, The League of
  Moveable Type. Mockup images: Unsplash / Pexels / Pixabay.

---

## Iteration 13 — Editor modularization + preview limit + font preview
- **Font Preview In Editor (P1 completed)** — Long-press on any font row in
  the Fonts tab opens a floating **preview card** modal showing a huge Aa
  headline, alphabet, digits, punctuation, pangram, and paragraph — all
  rendered in the target font. Single-tap still applies the font as the
  default. Cancel closes without changing anything.
- **Preview-mode 1-template limit** — A new `preview-limit.ts` helper
  tracks the single trial-tier template a user has opened. When a
  different trial-tier template is launched via **Go**, the app now shows:
  > "Preview limit reached — Trial mode lets you open one template above
  > your <tier>. You've already saved a preview template. Upgrade to
  > unlock every template in this tier." — with **See upgrade** CTA.
  The slot auto-clears when the user upgrades to a higher paid tier.
- **Editor refactor** — `app/editor/[id].tsx` went from **2,015 → 1,489
  lines** (−526). New modules under
  `src/components/editor/`:
  - `editor-constants.ts` — FONT_CATALOG, READING_THEMES, googleFontCssUrl
  - `editor-styles.ts` — the entire useStyles StyleSheet
  - `reading-themes-modal.tsx` — paper/sepia/focus picker
  - `font-picker-modal.tsx` — in-editor font family picker
- **pointerEvents cleanup** — removed the deprecated JSX prop from
  `app-header.tsx`'s confetti view; the two editor margin guides now
  keep `pointerEvents` inside style (RN 0.86 modern pattern).
- **tier.ts extraction (post-testing fix)** — After the testing agent
  flagged a require-cycle between `entitlements.ts ⇄ preview-limit.ts`,
  I moved the tier ordering primitives (`Tier`, `TIER_ORDER`,
  `tierRank`, `nextTier`, `tierMeets`) into a new dependency-free file
  `src/lib/tier.ts`. `entitlements.ts` re-exports them for backwards
  compat so no downstream imports needed to change.

## Iteration 14 — Phase A: Documents tabs, environment page controls
- **Documents tabs restructured** to: New here / Saved / Import / View others
  - "New here" routes straight to Home tab so people can pick a template
  - "Saved" is the default view of the user's documents
  - "Import" opens a new **ImportSheet** modal offering four sources:
    device storage (real DocumentPicker), Google Drive (opens the Drive
    app if installed else drive.google.com), email attachment and
    WhatsApp attachment (info cards with plain-language steps for the
    Share → My eScribe Engine flow).
  - "View others" lists parked/higher-tier templates each now stamped
    with an a/b/c/… letter badge that matches the Home landing screen.
- **Environment tab** page-behaviour section reshaped:
  - "Insert page numbers" renamed to **"Enable page numbers"**.
  - When on, a fresh 3×2 grid picks the location (top-left, top-centre,
    top-right, bottom-left, bottom-centre, bottom-right). Default =
    bottom-centre.
  - New **"Enable page rotation"** toggle. Copy explains the inline
    commands (rotate & lock, rotate & unlock) that will land in the
    editor in Phase B.
- **writer-prefs** gained `pageNumLocation` (`PageNumLocation`) and
  `pageRotation` (boolean), both persisted to AsyncStorage.

## Iteration 15 — Phase B1: Import warning + Editor rotation + numbering commands
- **Import warning** — the ImportSheet now shows a "Heads up — settings may
  be lost" prompt before opening the DocumentPicker. Explains that
  imported files come in as plain text/Markdown, so fonts, colours,
  margins, page numbers and rotation settings from the source file will
  not carry over. Uses native Alert on mobile and a themed Modal on
  react-native-web.
- **Editor rotation commands** — when Environment > Enable Page Rotation
  is ON, the editor sub-bar shows a **Rotation** pill. Tapping opens a
  menu with three anchors: **↺ Landscape lock**, **↺ Portrait lock**,
  **⇌ Rotate unlock**. Each inserts a pill marker into the document
  that later renders the rotation on subsequent pages during print /
  PDF export. Slash-typed forms `/rotate-lock`, `/rotate-lock-portrait`
  and `/rotate-unlock` automatically transform into the same pill via
  `parseSlashCommands()` on every onChange.
- **Editor page-numbering commands** — when Environment > Enable Page
  Numbers is ON, the sub-bar shows a **Numbering** pill. The menu
  offers five styles (**1**, **i**, **I**, **a**, **A**) and four
  commands (**Go sequential**, **Suppress**, **Change to**, **Start
  at**). Start-at reveals a number-pad input in-modal. Confirmation
  inserts a pill like `# Start at · A, B, C… · = 5`. Slash forms
  supported: `/pgnum start-at A 5`, `/pgnum change-to i`,
  `/pgnum suppress`, `/pgnum sequential`.
- **New modules** —
  `src/lib/editor-commands.ts` (marker HTML + slash parser),
  `src/components/editor/command-menus.tsx` (RotationMenu +
  NumberingMenu bottom sheets).

## Iteration 17 — Photo import extras
- **Auto-compression** — all photos passed through `expo-image-manipulator`
  before embedding. Longest edge is capped at **1600 px** and JPEG
  quality set to **0.85** (PNG re-encoded at max quality, GIF passed
  through untouched to preserve animation). Ends the 4K-photo-bloat
  problem entirely.
- **Multi-image import** — `ImagePicker.launchImageLibraryAsync` now
  runs with `allowsMultipleSelection: true` (up to 20). If two or more
  photos are chosen, each becomes its own `<figure>` separated by a
  `page-break-after: always` divider so PDF export prints each on its
  own page.
- **Editable captions** — the auto-caption (`<figcaption class="mee-
  photo-caption">`) now renders with a subtle dashed underline. Because
  the Rich Text Editor's contenteditable body wraps it, users just tap
  and rename inline. Printed CSS hides the guideline.
- **Cover from Photo** — after a single-photo pick, a new
  `PhotoInsertOptions` sheet offers **Figure** (inline) or **Cover**
  (full-page title layout with the caption underneath) — one tap for a
  polished cover.
- **New shared modules** —
  `src/lib/photo-import.ts` (pick + compress + HTML builders) and
  `src/components/photo-insert-options.tsx` (chooser sheet). Both the
  Import Sheet's Photo source and the editor's More → Insert Image
  route through the same helpers so behaviour stays consistent.

## Iteration 18 — 8 cover templates + Logo import
- **8 free-tier Cover templates** — Book, Report, Résumé, Thesis, Proposal,
  Newsletter, Journal, Pitch Deck. Each declares `type: "cover"` and lives
  in a new **Covers** category. All show `v1.00` chips on Home so writers
  can pick a cover from the very first launch.
- **Custom-property theming** — every cover HTML block starts with a
  `--mee-bg / --mee-ink / --mee-accent / --mee-muted` var block so the
  future Cover Studio can restyle a whole cover by rewriting variables.
- **Editable placeholders** — all copy is written as `[Placeholder Text]`
  square-bracket tokens so writers tap and rename inline (no field forms).
- **Logo import** — new source in the Import sheet AND a *More → Insert
  logo* action in the editor. Reuses the safe-format pipeline (JPG/PNG/
  GIF/WebP + auto-compression). Wraps the mark in a centred header block
  when creating a fresh branded doc.
- **API smoke**: /api/templates now returns **26** templates; 8 are covers.

## Iteration 19 — Cover Options tab + full customization
- **New skippable tab "Covers"** (step badge **C**) sits between Fonts (3)
  and Home (H) in the bottom bar. Writers can pick one of eight bundled
  Cover Options (Book, Report, Résumé, Thesis, Proposal, Newsletter,
  Journal, Pitch Deck) to slap on any document. Skipping is a first-class
  action — the tab is optional.
- **Renaming** — the eight are now called **Cover Options** in-product,
  and the Home template list filters them out so they don't get mixed
  up with actual body templates. Old sessions that persisted a cover as
  their template are silently migrated: the cover is promoted to the
  Cover Options slot and the template resets to freestyle.
- **Cover editor (bottom sheet)** — for every Cover Option, writers can:
  * flip **portrait ⇄ landscape** with a two-segment toggle
  * pick from **10 curated palettes** (Cream / Paper / Sepia / Midnight
    / Forest / Ocean / Linen / Ivory / Dusk Rose / Sage) — each palette
    rewrites the four `--mee-*` CSS variables in the cover in one go
  * pick from **14 open-source heading fonts** (Fraunces, Playfair
    Display, EB Garamond, Libre Baskerville, Merriweather, Cormorant
    Garamond, Abril Fatface, Inter, Work Sans, IBM Plex Sans, Bebas
    Neue, Oswald, Bitter, Caveat)
  * fill every `[Placeholder Text]` token with a TextInput row per
    field — placeholders are extracted from the raw cover HTML.
  * see a **live preview** — WebView on native so the real cover
    renders, plus a lightweight React-Native mock on web.
- **Home Go button** — creates a document that prepends the customised
  cover HTML (via `customiseCoverHtml`) in front of whatever template
  body the writer picked (or a blank body for Freestyle). The Go pill on
  Home shows "Cover · <name>" when a Cover Option is armed.
- **Paywall copy** — the baseline "Included in v1.00 · Free" box now
  spells out the eight Cover Options and calls out that they carry
  across every version forever.
- **Backend** — `/api/templates` and `/api/templates/{id}` now return
  the `type` field so the client can distinguish covers from body
  templates.
- **New modules**:
  - `src/lib/cover-customize.ts` — palettes, fonts, placeholder
    extraction, HTML rewriter, preview HTML builder.
  - `app/(tabs)/cover-options.tsx` — the new tab + editor modal.
- **Writer preferences** gained `coverOptionId` and `coverConfig`
  (persisted to AsyncStorage) so the Home tab picks up whatever the
  writer configured under Covers.


## Iteration 20 — Five-step nav + Cover Reset + Presets + Photo Suite + Multilingual

### 5-step nav rewire
- Bottom tab bar renumbered so the whole flow reads as 1 → 2 → 3 → 4 → 5:
  Documents (1) → Environment (2) → Fonts (3) → **Covers (4)** → **Home / Go (5)** → Settings.
- Home hero copy updated to "Tap one, then follow the 2, 3, 4, 5 steps to Go."
- Cover Options tab header eyebrow now reads "STEP 4 · SKIPPABLE".

### Cover Reset
- Every Cover Option editor gets a subtle Reset button in the header
  (small, `rotate-ccw` icon + label). Wipes colours, font and text
  overrides back to defaults while preserving orientation — writers
  rarely want to lose portrait/landscape when tweaking a colour.

### Cover Presets (device-local)
- New store: `src/lib/cover-presets.ts` — AsyncStorage-backed, capped at
  40 entries. Each preset is scoped to a specific Cover Option.
- Editor bottom-sheet grew a **PRESETS** section with:
  * "Save current" inline row (name field + tick / cancel)
  * horizontal chip strip of saved presets — tap to apply, × to delete
  * empty-state copy nudging first-time users
- Works offline forever, no auth, no cloud sync.

### Photo Suite (Phase 2)
- New module: `src/lib/photo-suite.ts` — baked rotation, frame HTML
  builders, reorder helpers, Cover Art HTML builder.
- **Baked rotate**: single-photo insert now has a Rotate 90° button that
  calls `expo-image-manipulator` so the rotation is part of the pixels
  (survives PDF export, not just a CSS transform).
- **Frame presets** — Polaroid, Postcard, Album (plus "None"). Selected
  from the insert options sheet or, for multi-select, the review sheet.
  Applies to the figure via HTML/CSS wrappers.
- **Multi-photo review sheet** — new `photo-multi-review.tsx`. After a
  multi-select import each photo appears as a row with a thumbnail,
  editable caption, up/down reorder arrows, per-row rotate, and remove.
  A frame chooser at the top applies to every photo.
- **Cover Art Studio** — new bottom sheet accessible from the Cover
  Options tab (highlighted card at the top of the list). Lets writers
  turn any photo into a full-page cover with title / subtitle / footer,
  four overlay styles (Gradient / Band / Framed / Clear), a palette and
  a font pick. Saves as an ad-hoc Cover Option identified by a
  `coverart_*` id; Home's Go button spots this and prepends the
  pre-baked HTML directly (no template fetch needed).

### Multilingual spellcheck (Phase 2)
- Bundled offline word-lists for **French (~80k)**, **Spanish (~55k)** and
  **Portuguese (~310k)** — extracted from the wooorm Hunspell
  dictionaries at build time (`scripts/build-dictionaries.js`) and
  stored in `assets/dictionaries/{fr,es,pt}-words.json`.
- `spellcheck.ts` refactored: `setLanguage(lang)`, `getLanguage()`,
  `supportedLanguages()` API. Each language lazy-loads on first pick so
  cold boot stays fast and users only pay for languages they use.
- Spellcheck modal gained a horizontal chip strip so writers can flip
  between English / Français / Español / Português in one tap.
- Tokeniser upgraded with Latin-1 supplement + Œ so accented tokens
  aren't misread.
- Total install size added: ≈5.9 MB across three languages (all
  royalty-free, LGPL/MPL/GPL).

### Files
- New: `src/lib/cover-presets.ts`, `src/lib/photo-suite.ts`,
  `src/components/photo-multi-review.tsx`,
  `src/components/cover-art-studio.tsx`,
  `scripts/build-dictionaries.js`,
  `assets/dictionaries/{fr,es,pt}-words.json`.
- Rewritten: `src/lib/spellcheck.ts`, `src/components/photo-insert-options.tsx`.
- Touched: `app/(tabs)/{_layout,index,cover-options}.tsx`,
  `app/editor/[id].tsx`, `src/components/editor/spellcheck-modal.tsx`,
  `src/components/import-sheet.tsx`.


## Iteration 21 — Boot splash + Multilingual Phase 3 + All-languages Mode

### Boot splash
- New root-mounted `BootSplash` component (`src/components/boot-splash.tsx`).
- Full-screen cream backdrop, big MEE wordmark (220 × 130), the app name,
  a small "FREE · OPEN-SOURCE FONTS · OFFLINE" tag, a rule and the app
  version pulled live from `Constants.expoConfig.version`.
- Animates in (spring + fade), holds for 1.6 s, fades out over 0.4 s.
- Wired into `app/_layout.tsx` so it sits above the router until the
  fade completes.
- Home tab title reverted to **Home** with the "5" step badge intact —
  user confirmed the Home label is fine, it's the Go *step* that's #5.

### Multilingual spellcheck — Phase 3 + Phase 4
- Added offline word-lists for **Deutsch (~48 k)** and **Русский (~146 k)**
  bundled from the wooorm `dictionary-de` / `dictionary-ru` Hunspell dicts.
- Build script (`scripts/build-dictionaries.js`) now reads dicts as UTF-8
  (all wooorm dicts declare `SET UTF-8`), and accepts the Cyrillic range
  \u0400–\u04FF alongside Latin ranges so RU actually populates.
- `spellcheck.ts` `SpellcheckLanguage` type widened to include `de` / `ru`;
  each still lazy-loads on first pick so cold boot stays fast.
- Tokeniser regex upgraded to accept ß + Cyrillic so accented tokens
  aren't misread.
- **All-languages Mode** — new `setCombinedMode(on)` / `isCombinedMode()`
  API. When on, `isCorrect` / `suggest` / `scanText` accept a word if
  it exists in ANY loaded language set (union check). Toggling on
  eagerly loads every language wordlist so subsequent checks stay sync.
- Spellcheck modal grew an "All" chip at the head of the language strip
  (checkbox affordance) that toggles the combined mode. Picking any
  single language re-disables the combined mode.
- Editor "More" panel copy updated: "Spellcheck · Offline squiggles
  across 6 bundled languages — English, Français, Español, Português,
  Deutsch and Русский."

### Files
- New: `src/components/boot-splash.tsx`, `assets/dictionaries/de-words.json`,
  `assets/dictionaries/ru-words.json`.
- Rewritten: `app/_layout.tsx`, `src/lib/spellcheck.ts`.
- Touched: `app/(tabs)/_layout.tsx`, `app/editor/[id].tsx`,
  `src/components/editor/spellcheck-modal.tsx`,
  `scripts/build-dictionaries.js`.
- Total install size for 5 non-English dicts now ≈ 10 MB
  (fr 1 MB, es 0.6 MB, pt 4.3 MB, de 0.6 MB, ru 3.4 MB). $0 cost.



## Iteration 22 — Start screen route + Home choice popup + Step-5 relocation

### Start screen at /start
- New standalone route `app/start.tsx` — same layout as the boot splash
  (big MEE wordmark, app name, "FREE · OPEN-SOURCE FONTS · OFFLINE" tag,
  live `Constants.expoConfig.version`) plus two pills at the bottom of
  the screen:
  * **Home** (filled) → `router.replace("/(tabs)")`
  * **Close** (outlined) → android `BackHandler.exitApp()`, web falls
    back to `window.close() / history.back()`, iOS no-op (Apple forbids
    programmatic exit).

### Home choice popup
- Every time the Home tab receives focus, a modal pops with
  **"WELCOME BACK · Start or Home?"** and two pills:
  * **Start** → `router.push("/start")`
  * **Home** → dismiss + stay
- Wired via `useFocusEffect` so navigating away and back re-opens it.
- Tapping the backdrop stays on Home too.

### Step-5 relocated to the Go FAB
- Removed the "5" step badge from the Home tab icon — Home is now a
  plain house glyph in the tab bar.
- The **Go** FAB on the Home page already renders a small step chip;
  that chip is now **"5"** so writers see the wizard end on the Go
  button itself rather than on a tab.

### Files
- New: `app/start.tsx`.

## Iteration 23 — Start recents + GCA credit + Close confirmation

### Start recents ("Pick up where you left off")
- Under the tagline on the Start screen, tucked a compact card that
  lists the writer's **three most-recent documents** (title, timeago,
  word count). One-tap resume via `router.push("/editor/{id}")`.
- Uses the existing `/api/documents` list; sorted by `updated_at ??
  created_at` DESC, sliced to 3.
- Card only renders when at least one document exists so first-run
  writers get a cleaner landing.

### GCA credit + website
- Under the "Version 1.0.0" line, added:
  * `Brought to you by GCA` (small, subtle)
  * `www.gcazone.com` — brand-coloured, underlined on the Start screen;
    tappable via `Linking.openURL()` so native builds hand off to the
    platform browser.
- Same credit + website mirrored on the **boot splash** for consistency
  (not tappable there — the splash is dismissable, they can tap it on
  the Start screen).

### Close confirmation
- The Close pill on the Start screen now flips into a red **"Really
  close?"** pill on first tap. Directly beneath it, a subtle
  "× Never mind" link cancels the arm-close state.
- Second tap on "Really close?" runs the same platform-specific exit
  (`BackHandler.exitApp()` on Android, best-effort `window.close()` /
  history-back on web, no-op on iOS per Apple policy).

### Files
- Rewritten: `app/start.tsx`.
- Touched: `src/components/boot-splash.tsx` (credit + website).

## Iteration 24 — TM superscript on the MEE logo (everywhere)

- New `LogoWithTm` helper (`src/components/logo-with-tm.tsx`) so every
  surface renders the wordmark + trademark mark identically.
- **TM** sits just outside the top-right corner of the logo (offset
  `right:-14 / top:-10` on the big Start / boot splash, `right:-6 /
  top:-6` on the header). A cream text-shadow keeps it legible over
  the striped wordmark and any cream background.
- Applied to:
  * Boot splash (initial launch)
  * Start screen (bigger canvas)

## Iteration 25 — Start-page lock, unlock flow, and auto-lock

### Security library
- New `src/lib/security.ts` — stores a SHA-256 hash of the writer's
  secret in Expo SecureStore, plus a plain-text hint, attempt counter,
  and lockout timestamp. Never stores the raw secret. Ships with
  `readSecurity()`, `setSecurity()`, `clearSecurity()`,
  `attemptUnlock()`, `setAutoLock()`, `unlockWithDevice()` (via
  `expo-local-authentication`).
- Two lock flavours: **5-digit PIN** (numeric) and **alphanumeric
  passcode** (4-12 letters + numbers, no symbols). Both accept a
  60-char hint.
- **5 wrong tries → 15-minute lockout**. Counter and lockout time both
  persisted so relaunching doesn't reset them. `resetAttempts()` runs
  after a successful device-level unlock.
- **Auto-lock**: independent on/off toggle plus a **10 / 20 / 30 min**
  duration picker so occasional heavy thinkers and researchers can
  keep the pin off during long stretches without touching the phone.
  Persisted preferences survive turning the primary lock off and back
  on.

### Settings screen
- Added "SECURITY" section on `/settings` linking to the new
  `/security` route.

### /security screen
- Preview of the current mode (off / PIN / passcode) with a "Turn off"
  destructive button.
- Method segment (5-digit PIN ⇄ alphanumeric passcode) drives the
  secret input's rules and keyboard.
- Hint field (60 chars) with a nudge to keep it vague.
- Enable / Update button (disabled until the secret is valid).
- Below the primary controls: "Auto-lock on inactivity" — a system
  Switch plus three duration chips revealed only when the toggle is on.
  When auto-lock is on but no lock is configured, a small italic note
  reminds writers it's inert without a secret.
- Back to Settings link.

### Start-page unlock flow
- When a lock is configured AND this session hasn't unlocked, the
  "Pick up where you left off" recents block is **hidden**.
- A brand pill labelled "Enter PIN" / "Enter Passcode" sits ABOVE the
  Home + Close/Minimise row.
- Tapping it opens a bottom sheet with:
  * secret input (centred, letter-spaced for that "type your PIN"
    feel);
  * "Show hint / Hide hint" toggle (only when a hint was set);
  * a live attempt counter — "N tries left before a 15-minute lockout";
  * on the 5th miss, a red locked-out state with an mm:ss countdown;
  * **"Recover with device PIN / biometrics"** falls back to
    `LocalAuthentication.authenticateAsync` which uses the OS
    biometric or device PIN prompt.
- On success (session-scoped, no persistence) the recents block reveals
  so the writer can jump straight into a doc.

### Auto-lock enforcement
- New `src/lib/auto-lock.ts` `useAutoLock()` hook — mounted once in
  `app/_layout.tsx`. Watches `AppState` background/active transitions:
  on resume, if a lock is configured, auto-lock is on and the elapsed
  background time exceeded the threshold, we `router.replace("/start")`
  so the unlock sheet gates access again.
- Mirrors how banking / password apps behave — measures background
  time, not in-foreground idle time, so writers aren't interrupted
  mid-typing.

### iOS Close → Minimise
- `CLOSE_LABEL` and the confirm phrase both switch to "Minimise" /
  "Really minimise?" on iOS since Apple forbids programmatic exit; the
  underlying commit still no-ops on iOS but at least the label matches
  what actually happens.

### Files
- New: `src/lib/security.ts`, `src/lib/auto-lock.ts`, `app/security.tsx`.
- Rewritten: `app/start.tsx`.
- Touched: `app/(tabs)/settings.tsx`, `app/_layout.tsx`.
- Dependencies added: `expo-local-authentication`, `expo-crypto`.

  * Every tab's App header (top-of-screen)


- Touched: `app/(tabs)/_layout.tsx`, `app/(tabs)/index.tsx`.

## Iteration 26 — EULA gate + OTA updates + Recovery code + Lock chip + Recents mask + Minimise

### EULA & first-run gate
- Full EULA text lives in `src/lib/eula.ts`, versioned as **1.0.0 · 24
  June 2026**. Publisher line reads "GCA (George Creative Advisory)"
  in the EULA document only. Everywhere else stays "GCA".
- New route `app/eula.tsx` supports two modes:
  * `mode=gate` — first-run overlay. Writer must **scroll to the
    bottom** before the Accept button un-greys ("Scroll to the end
    to accept" → "I have read and accept"). On accept, we replace
    into `/(tabs)`.
  * `mode=view` — read-only viewer reachable from the Settings
    "End-User License Agreement" hyperlink and the Start-page footer
    link.
- Both modes ship a **Download / share** button that writes the EULA
  to the platform share sheet (`expo-file-system` + `expo-sharing`)
  on native and triggers a Blob download on web.
- Acceptance is versioned via `src/lib/eula-storage.ts`. Bumping
  `EULA_VERSION` forces a re-accept on next launch.
- Root layout gates on `isEulaCurrent()` after the boot splash — if
  the writer hasn't accepted the current version, we route them to
  `/eula?mode=gate` before the tabs mount.

### OTA update polling
- `expo-updates` added as a dep. Root layout calls
  `Updates.checkForUpdateAsync()` on cold launch (best-effort — no-op
  in dev/web/Expo Go). If a new bundle is available we fetch it and
  let it apply on next open. Store submissions still cover major
  version bumps.
- Explained the split for the writer: **store update = version bump**
  (Publish button), **OTA push = minor JS/asset tweaks** (auto).

### Locked Preview Mask
- When a Start-page lock is armed AND recents exist AND this session
  is still locked, the "Pick up where you left off" block is replaced
  with a dashed placeholder chip labelled "🔒 RECENTS HIDDEN — Unlock
  below to reveal N recent docs".

### App-wide Lock chip
- App header now renders a small padlock chip beside the version pill
  whenever a lock is configured (independent of unlock state — always
  visible so writers know the app is armed).

### Backup Recovery Code
- Security screen surfaces a "Backup recovery code" card once a lock
  is enabled. One tap generates a 16-character alphanumeric code
  formatted as **XXXX-XXXX-XXXX-XXXX** (unambiguous alphabet, no O/0
  or I/1). Only the hash is stored; the raw code is shown once and
  can be selected/copied on the spot.
- The unlock sheet on the Start page grew a new secondary action —
  **"I have a backup recovery code"** — that reveals an input for the
  code. Successful entry unlocks the app and single-uses the code
  (the stored hash is deleted so a compromised code doesn't linger).
- Regenerating a code invalidates the old.

### iOS → Minimise
- Start-page Close pill now reads "Minimise" / "Really minimise?" on
  iOS since Apple forbids programmatic exit. Underlying commit stays
  a no-op — the honest label is the upgrade.

### Files
- New: `app/eula.tsx`, `src/lib/eula.ts`, `src/lib/eula-storage.ts`.
- Rewritten: `app/_layout.tsx`.
- Touched: `app/start.tsx`, `app/security.tsx`, `app/(tabs)/settings.tsx`,
  `src/components/app-header.tsx`, `src/lib/security.ts`.
- Dependencies added: `expo-updates`, `expo-file-system`, `expo-sharing`.



## Iteration 27 — Manual OTA "Check for updates" row + EULA export verified

### Manual OTA control (Settings → About)
- Added a **Check for updates** row (download-cloud icon) between
  "Licenses & Credits" and "App". Tapping it calls
  `Updates.checkForUpdateAsync()`, then either:
    - shows *"You're up to date"* when nothing new is available,
    - fetches the new bundle and offers **Reload now / Later** so the
      writer isn't yanked mid-sentence,
    - or gracefully explains *"Updates unavailable here"* when
      `Updates.isEnabled === false` (dev / Expo Go / web preview).
- Inline `ActivityIndicator` while the check is in flight.
- Prior cold-launch polling in `_layout.tsx` untouched — this is
  additive: the writer can now poke it on-demand.

### EULA export — already wired, re-verified
- `app/eula.tsx` already ships a **Download / share** button that
  writes `mee-eula-v{version}.txt` to the cache directory and hands
  it to `expo-sharing`. Web fallback creates a Blob URL and triggers
  a download. No changes needed.

### Files touched
- `app/(tabs)/settings.tsx` (new row + handler).

## Iteration 28 — Update-ready badge on Settings tab

### Update-ready store
- New `src/lib/updates-store.ts` — a tiny `useSyncExternalStore` +
  AsyncStorage-backed flag. Both the cold-launch OTA poller in
  `_layout.tsx` and the manual "Check for updates" row in Settings
  now flip this to `true` when `Updates.fetchUpdateAsync()` succeeds.
  Persistence means the badge survives an app-kill (the bundle is
  already sitting on disk waiting for reload — the reminder should
  survive too).

### UI
- `(tabs)/_layout.tsx` renders a **red 8×8 dot** on the Settings gear
  when the flag is up.
- Settings "Check for updates" row grows a compact **UPDATE READY**
  pill and its subline flips to *"Tap to reload and apply the new
  bundle"*. Tapping now short-circuits the network round-trip and
  jumps straight to the Reload / Later prompt.
- Reloading (via `Updates.reloadAsync`) clears the flag.

### Dev conveniences
- `__DEV__` toggle "Simulate update-ready badge" so we can preview
  the state without pushing a real OTA.


## Iteration 29 — Documents multi-select + search, Cover preset backup, Editor photo-insertion refactor

### Documents · Multi-select
- Long-press any document row on the Documents tab to enter
  **selection mode**. The chip row is replaced by a selection bar:
  **× count · Share · Delete**.
- Regular tap in selection mode toggles that row's inclusion; long-
  press also toggles (so a second long-press adds a neighbour). Tap
  the **×** to exit and drop the selection.
- **Bulk delete** — sequential DELETE calls (nicer to the audit
  trail than parallel) with a single "Delete N documents?" alert.
- **Bulk share** — fetches every selected doc, bundles them into a
  single `.txt` (title dividers + `content_text`) and hands off to
  the OS share sheet (web fallback: Blob download).
- Selection mode hides the delete icon on individual rows to avoid
  a misleading "single-row nuke" gesture while multi-select is on.

### Documents · Search
- New search bar above the chip row on the **Saved** filter. Live
  filters `title` **and** `content_preview` (case-insensitive).
- Search bar auto-hides when the writer enters selection mode so
  the selection bar has the full width to breathe.
- Empty state has a friendly "No drafts match … Clear search" chip.

### Cover preset backup
- New `src/lib/cover-presets-backup.ts` exposes
  `exportCoverPresets()` / `importCoverPresets()`. Wire format is a
  human-readable JSON envelope
  (`kind: "mee.cover_presets.backup", version: 1, ...`) so the
  writer can eyeball or prune before restore.
- Security screen (below the Backup Recovery Code card) grows a
  **Cover preset backup** card with live preset count and two
  buttons — **Back up** (share sheet) and **Restore** (document
  picker). Restore merges into the existing store; already-present
  ids are skipped, imported names get a `Restored · ` prefix so
  the writer can distinguish them.

### Editor photo-insertion refactor
- Extracted the entire photo-insertion flow (state, picker calls,
  cover / figure / logo commit logic, multi-photo review page-
  break stitching) into `src/components/editor/use-photo-
  insertion.tsx` as a `usePhotoInsertion({ insertHtmlAtCaret })`
  hook that returns
  `{ pickAndInsertImage, pickAndInsertLogo, overlays }`.
- `app/editor/[id].tsx` dropped from **1665 → 1579 lines**. The
  hook owns 147 LoC of tightly-scoped logic. The two modals
  (`PhotoInsertOptions`, `PhotoMultiReview`) are now rendered by
  `{photoInsert.overlays}` in one JSX slot instead of two.
- Editor no longer imports `pickAndProcessPhotos`,
  `buildCoverHtml` (from photo-import), `buildFiguresHtml`,
  `buildLogoHtml`, `ProcessedPhoto`, `PhotoInsertOptions`,
  `PhotoInsertStyle`, `PhotoMultiReview` — all encapsulated.
- Local `buildCoverHtml(title, subtitle, author)` (for the manual
  cover generator) is intentionally kept in the editor since it's
  a form-driven generator, not a photo-driven one.

### Files
- New: `src/lib/updates-store.ts` (from iter 28, referenced here
  for completeness), `src/lib/cover-presets-backup.ts`,
  `src/components/editor/use-photo-insertion.tsx`.
- Touched: `app/(tabs)/documents.tsx`, `app/security.tsx`,
  `app/editor/[id].tsx`.


## Iteration 30 — Tier restructure (Free → Basic $9.99, new pricing)

### The switch
- Renamed the entry `Tier` enum from `"free"` → `"blueprint"` across the
  entire codebase (frontend + backend + tests). Every literal string
  swap was intentional; no shim / migration layer.
- Prices: Basic **$9.99** (was $0) · Studio $19.99 · Plus **$29.99**
  (was $49.99) · Premium **$39.99** (was $69.99).
- Product IDs re-namespaced to `my_escribe_engine_*` (rebranded from
  `my_easy_editor_*`).
- Trial duration bumped 7 → **10 days** everywhere (mock, alerts,
  paywall CTA).
- `iap.startTrial()` and `iap.purchaseTier()` guards changed from
  `tier === "free"` (reject) to `!TIER_ORDER.includes(tier)` — so
  Basic can now be trialed / purchased like any other tier.

### Entitlements rewired (`src/lib/entitlements.ts`)
Completely rewrote the `FeatureKey` list and `FEATURE_TIER` map to
match the June 2026 tier design. Key moves:
- **Studio (up from Basic)**: `app_lock`, `spellcheck_author`,
  `themes_author`, `multilingual_ui`, `user_templates`
- **Plus (up from universal)**: `recovery_code`,
  `cover_presets_device`, `spellcheck_studio`, `themes_studio`,
  `ai_writing_assist`, `distraction_timer` (moved up from Studio)
- **Premium (up from universal)**: `auto_lock`,
  `locked_recents_mask`, `cover_preset_backup`, `themes_carpet`,
  `spellcheck_carpet`, `handwriting`, `version_history_carpet`
- Retired keys that made no sense in the new layout:
  `custom_font_sizing` (now universal, no gate needed),
  `version_history_30` (rolled up into a new cascade), any
  `Exclude<Tier, "free">` type constraint.

### Paywall / Settings copy
- Baseline card renamed "Included in v1.00 · **Basic**" (was Free).
- New per-tier taglines and feature bullets — every tier now has its
  own "specific pull" surfaced clearly:
  - Studio: French/Spanish/Portuguese, app lock, tables, templates
  - Plus: Russian/Hindi, AI assist, cloud sync, 3 more themes
  - Premium: German/Chinese, auto-lock, handwriting, custom fonts

### Backend
- `templates_data.py` + `cover_templates_data.py`: `min_tier: "free"`
  → `min_tier: "blueprint"` on all 13 baseline rows.
- `server.py` trial endpoint accepts `"blueprint"` as a valid tier now.
- Tests updated to assert `by_tier == {"blueprint": 29, ...}` on the
  fonts count and `{"blueprint": 5, ...}` on the template count.

### Deferred to Phase 2
- Bundling Hindi (SIL) + Chinese (OpenCC) hunspell dictionaries.
- Shipping the 8 new theme options (Blue, Dark, Yellow, Green, Red,
  Indigo, Violet, Black-and-White).
- Extending version-history retention (30/60/90/120-day cascade).
- Save-as-template / Import-as-template flow (Studio power feature).
- AI writing assist (Plus) + Handwriting-to-text (Premium) shells.

### Deferred to Phase 1b (paywall enforcement)
- First-launch auto-start of the 10-day Basic trial after EULA.
- Post-trial hard paywall gate (currently the app still runs at
  "Basic" indefinitely if nothing is purchased, matching the old
  "free" behaviour so nothing breaks mid-review).


## Iteration 31 — Phase 1b Trial Enforcement (auto-start + hard paywall)

### License / trial store (`src/lib/license.ts`)
- New dedicated slot for the **10-day Basic onboarding trial**, stored
  under `license.basic_trial_started`. Deliberately separate from
  `iap.startTrial()` (which is reserved for tier-upgrade trials
  Basic → Studio, Studio → Plus, etc.) so writers don't burn their
  upgrade trial the second they open the app.
- `startBasicTrialIfNeeded()` — idempotent, called from EULA accept
  and from `_layout` cold-launch (defensive for pre-Iter-31 installs
  whose EULA is already stamped).
- `useLicense()` hook — reactive snapshot with `{ hasLicense, reason,
  basicTrial }`, polls every 60s to catch the moment of expiry even
  while the writer's parked in the editor.
- Dev helpers: `resetBasicTrial()`, `expireBasicTrialNow()`.

### Trial gate (`src/components/trial-gate.tsx`)
- Wraps the `Stack` in `_layout.tsx`. When `reason ===
  "basic_trial_expired"` it renders `<Paywall dismissible={false}
  gateHeader={...}/>` — no X button, no backdrop dismissal.
- Gate copy: **"TRIAL ENDED · Your 10-day Basic trial is up · Buy
  Basic for $9.99 to keep writing, pick a higher tier for more
  features, or restore an existing purchase."**
- `Paywall` grew a `dismissible` and `gateHeader` prop to support the
  variant without duplicating layout / bullets.

### Settings surface
- New **trial countdown banner** above the Upgrade card while the
  Basic trial is active: *"10-day Basic trial · **N days left**. Buy
  Basic ($9.99) anytime to keep writing."*
- Two new dev rows (visible only when `__DEV__`):
  - **Dev · Reset Basic trial** — clears the slot so the next launch
    behaves like a first install.
  - **Dev · Expire Basic trial (simulate lock)** — writes a start
    date 11 days ago so QA can preview the gate without waiting.

### First-launch flow
- `eula.tsx` accept handler now calls
  `startBasicTrialIfNeeded()` before `router.replace("/(tabs)")` so
  the countdown starts the moment the writer commits legally.
- `_layout.tsx` also starts the trial on cold launch when the EULA is
  already current — makes the upgrade safe for existing dev-preview
  users who accepted an earlier EULA before this iteration landed.

### Deferred
- Server-side trial persistence is unchanged — `iap.startTrial` still
  hits `/api/trials` for the tier-upgrade slot only. The Basic
  onboarding trial is device-local; if a writer reinstalls before the
  10 days are up they get a fresh trial. That's a deliberate MVP
  trade-off (no anti-reinstall gate on a $9.99 tier).


## Iteration 32 — Onboarding tour

### 3-slide tour (`app/onboarding.tsx`)
- Runs once after EULA accept, before the writer lands on `/(tabs)`.
- Slide 1 · **YOUR TRIAL** — "10 days on the house". Explains what's
  active during the countdown so writers don't waste days hunting.
- Slide 2 · **WHAT'S INCLUDED** — "5 templates + 8 covers to spark
  you". Anchors the Basic value story.
- Slide 3 · **UPGRADE ANYTIME** — teases Studio $19.99, Plus $29.99,
  Premium $39.99 with one benefit line each.
- Progress dots at the top, contextual CTA button per slide
  ("Show me what I have" → "And what if I want more?" → "Start writing").
- Back arrow becomes disabled on slide 1; Skip is always available.

### Storage
- `src/lib/onboarding-storage.ts` — versioned flag
  (`mee.onboarding_completed_version`). Bump `ONBOARDING_VERSION`
  when the copy changes materially so returning writers see the new
  tour.

### Wiring
- `eula.tsx` accept handler now routes to `/onboarding` on first run
  and skips straight to `/(tabs)` if the tour is already done.
- New dev rows on Settings: **Reset onboarding tour** and **Preview
  onboarding tour** so QA can replay without wiping other state.


## Iteration 33 — Trial Dashboard + User Templates (Studio)

### Trial Dashboard Widget (Start page)
- `start.tsx` grows a slim **10-DAY BASIC TRIAL** card between the
  tagline and the Recents block. Three columns:
  - **N days / N hours** remaining
  - **N docs** created on this device
  - **N words** total
- Hides automatically once the trial ends or a purchase happens — no
  point nagging past that point.
- Uses `useLicense()` + the existing `useQuery(["documents"])` so it
  refreshes in lock-step with the rest of the app.

### User Templates (Studio+ feature)
- New `src/lib/user-templates.ts` — AsyncStorage-backed CRUD for
  device-local templates:
  - `listUserTemplates()`, `saveDocAsUserTemplate()`,
    `deleteUserTemplate()`, `importFileAsUserTemplate()`.
  - Import supports .txt, .md (auto-detects markdown even without
    the extension), .rtf (cheap control-word strip) and .html
    (raw pass-through). Anything else is wrapped as plain text.
  - Pub/sub emitter so subscribers (Home tab) re-render on save.
- `SaveAsTemplateSheet` — bottom-sheet modal prompting name +
  description. Defaults name to the current document's title.
- Editor "More" tray adds two rows, gated on `has("user_templates")`:
  - **Save as Template · Studio** — opens the sheet with a lock badge
    if the writer isn't on Studio+, otherwise saves the current doc's
    HTML as a new user template.
  - **Import as Template · Studio** — calls
    `importFileAsUserTemplate()` and pops a confirmation toast.
- Home tab grows a **MY TEMPLATES** strip (Studio+ only) above the
  built-in template list. Shows up to 6, tap to select, long-press to
  delete with confirm.
- `writer-prefs.templateId` uses a `user:<id>` convention for user
  templates. `createDoc` mutation detects the prefix and reads from
  local storage instead of hitting `api.getTemplate`.

### Deferred (Phase 2 continued)
- Cloud sync of user templates (will fold into the existing Plus
  Cloud Sync when that ships).
- .docx as a user-template source (needs a native decoder).


## Iteration 34 — Themes + Dictionaries (Phase 2)

### 8 new reading themes (11 total, tier-gated)
- `editor-constants.ts` gained 8 new `ReadingTheme` entries with real
  paper backgrounds + text colors — not just palette swaps:
  - Studio adds **Blue** (`#E7EEF5` on ink-navy) + **Dark** (true
    dark mode, `#1B1D22` bg / `#F1EEE7` text).
  - Plus adds **Yellow** (parchment), **Green** (moss), **Red**
    (terra).
  - Premium adds **Indigo** (dusk), **Violet** (orchid), **Black
    & White** (pure high-contrast).
- New `READING_THEME_TIER` map — the picker uses it via
  `tierMeets(effectiveTier, requiredTier)` so locks light up per
  writer.
- Rewrote `ReadingThemesModal` to iterate all 11, render live swatch
  previews, and show a compact "STUDIO / PLUS / PREMIUM" chip on the
  locked ones. Tap a locked theme → paywall (routed via new
  `onLockedTap` callback).
- Wrapped the picker body in a `ScrollView` so 11 rows fit at any
  device height.

### Hindi + Chinese spellcheck dictionaries
- Bundled starter wordlists as `assets/dictionaries/{hi,zh}-words.json`
  generated by the new `scripts/build-hi-zh-dictionaries.py`.
  - **Hindi** — 600+ common words in Devanagari (pronouns, verbs,
    nouns, adjectives, days/months, tech terms). Compiled from
    public-domain frequency data and everyday vocabulary.
  - **Chinese (Simplified)** — ~550 HSK 1–4 core characters and
    high-frequency compounds. Runtime falls back to
    character-by-character validation for compound tokens the
    wordlist doesn't cover.
- `SpellcheckLanguage` type expanded to include `hi` + `zh`.
- Tokeniser regex extended with Devanagari (`\u0900-\u097F`) + CJK
  (`\u3400-\u4DBF`, `\u4E00-\u9FFF`, `\uF900-\uFAFF`) so paragraphs
  in either script actually tokenise.
- `isCorrect()` gained a CJK fallback: if the whole Han-run isn't in
  the set, accept when every individual character is — reasonable
  bar for a starter dictionary, avoids flagging every Chinese sentence.

### Tier gating for language toggles
- New `SPELLCHECK_LANGUAGE_TIER` map:
  - **Basic** — English
  - **Studio** — +French, Spanish, Portuguese
  - **Plus** — +Russian, Hindi
  - **Premium** — +German, Chinese
- `SpellcheckModal` grew `effectiveTier` + `onLockedTap` props.
  Locked language chips show a `· <TIER>` suffix and route to the
  paywall on tap.
- `setCombinedMode(on, allowed?)` accepts an optional whitelist so
  the "All languages" toggle only unions dictionaries the writer
  has actually unlocked — a Basic writer's combined check no longer
  silently reads Premium wordlists.

### Files
- New: `scripts/build-hi-zh-dictionaries.py`,
  `assets/dictionaries/hi-words.json`,
  `assets/dictionaries/zh-words.json`.
- Rewrote: `src/components/editor/reading-themes-modal.tsx`.
- Touched: `src/components/editor/editor-constants.ts`,
  `src/lib/spellcheck.ts`,
  `src/components/editor/spellcheck-modal.tsx`,
  `app/editor/[id].tsx`.


## Iteration 35 — Version History Cascade

### Backend (`backend/server.py`)
- New `document_versions` collection (auto-created on first insert).
- Snapshot on every PUT to `/api/documents/{id}` — BUT only when
  either `content_html` or `title` actually changed AND the last
  snapshot for this doc is older than 60 seconds. Prevents autosave
  bursts from creating dozens of near-identical entries.
- New models `DocumentVersionSummary` + `DocumentVersionFull` and
  three endpoints:
  - `GET /api/documents/{id}/versions` — summary list (limit 200,
    newest first, without HTML/text payloads to keep the response
    slim).
  - `GET /api/documents/{id}/versions/{version_id}` — full payload
    including content_html + content_text.
  - `POST /api/documents/{id}/versions/{version_id}/restore` —
    snapshots the current state THEN copies the picked snapshot
    back onto the document. Reversible.
- New `_preview_from_html()` helper for the tag-stripped 140-char
  preview stored per snapshot.

### Frontend
- New `src/components/editor/version-history-modal.tsx` — bottom-
  sheet modal that lists snapshots with human-readable ages ("just
  now", "3m ago", "2d ago", "Sep 12") + a per-row **Restore**
  button.
- Restore triggers a confirm alert ("current draft will be
  snapshotted first"), then `api.restoreVersion()` and invalidates
  the document + versions queries so the editor re-reads.
- Retention gate lives client-side per tier:
  - **Basic** — 30 days
  - **Studio** — 60 days
  - **Plus** — 90 days
  - **Premium** — 120 days
  Snapshots older than the writer's window are omitted from the
  list; a "**N older snapshots beyond your 30-day window. Upgrade
  to see more history**" chevron banner routes to the paywall.
- Editor "More" tray gains a **Version history** row that opens the
  modal.

### API surface changes
- `api.ts` gained `DocumentVersionSummary` type +
  `listVersions(id)` and `restoreVersion(docId, versionId)`.

### Trade-offs
- Snapshotting the previous state on every content-changing PUT
  (throttled 60s) is a lightweight middle-ground vs. a full diff-
  based history. Simple enough that a Mongo document limit is
  unlikely to be an issue for anyone but the heaviest daily writer,
  who'd be on Premium anyway.
- Server currently DOESN'T auto-prune snapshots past 120 days.
  Client filters by tier retention already; a cron sweep can be
  added later without changing the API shape.

### Files
- New: `src/components/editor/version-history-modal.tsx`.
- Touched: `backend/server.py`, `src/lib/api.ts`,
  `app/editor/[id].tsx`.



## Iteration — .docx import (Studio+)

### Scope
Studio and Carpet writers can now pick a Microsoft Word `.docx`
file and either save it as a User Template OR open it as a brand-new
document. Every import shows a 3-way chooser (Cancel / New document /
Save as template) so writers pick the right destination each time.

### What we built
- **Pure-JS DOCX parser** — `src/lib/docx-import.ts` unzips a `.docx`
  archive with `jszip`, reads `word/document.xml`, and walks the
  WordprocessingML nodes into clean HTML. Covers:
    - Paragraphs, alignment (left/center/right/justify)
    - Headings 1-4 (`w:pStyle` incl. localised variants)
    - Runs w/ bold, italic, underline, strikethrough
    - Line breaks (`w:br`) and tabs (`w:tab`)
    - Bullet & numbered lists (`w:numPr`) — grouped into `<ul>`/`<ol>`
    - Hyperlink runs (renders styled anchor; target dropped in MVP)
    - Basic tables (`w:tbl` → `<table>` with borders)
- **Unified import flow** — `pickAndParseImportableFile({allowDocx})`
  in `user-templates.ts` handles the picker + parse without saving.
  The old `importFileAsUserTemplate` still works for backward-compat.
- **Editor** — the "Import as Template" row is now a general "Import
  file" row. After a successful parse it shows an Alert with three
  buttons: **Cancel**, **New document** (creates via
  `api.createDocument` + navigates), **Save as template** (persists
  through `saveDocAsUserTemplate`). Label suffix reads `· +.docx`
  when the Studio+ tier is active.
- **Home tab** — MY TEMPLATES card is now always visible for Author+
  and grows a top-right **Import** pill. Label auto-adjusts between
  `Import .md / .txt / .rtf` (Author) and `Import .docx / .md / .txt`
  (Studio+). Empty-state copy invites writers to import.
- **Gating** — `.docx` mime type only offered when
  `ent.has("docx_import")` (Studio+). Blueprint users don't see the
  card at all; the pill / menu handler routes to the paywall as a
  defensive guard.

### Trade-offs
- No `numbering.xml` lookup — every list defaults to `<ul>` unless the
  `pStyle` name hints "ListNumber". Good enough for the 95% case; a
  future pass can wire the numbering definitions for perfect fidelity.
- Hyperlink targets are dropped (kept the visual style). Chasing
  `_rels/document.xml.rels` is a follow-up.
- Images embedded in the .docx aren't imported yet — the runs render
  without them. Writers keep every piece of *text* content.

### Files
- New: `src/lib/docx-import.ts`, `backend/tests/test_docx_import_regression.py`.
- Touched: `src/lib/user-templates.ts`, `app/editor/[id].tsx`,
  `src/components/editor/modals/more-options-modal.tsx`,
  `app/(tabs)/index.tsx`.
- Deps: added `jszip@3.10.2`.



## Iteration — .docx fidelity pass (hyperlinks + images + numbering)

Follow-up polish on the .docx importer so writers keep everything
they had in Word, not just the plain text.

### What changed
- **Hyperlink targets are preserved.** Parser now loads
  `word/_rels/document.xml.rels` and resolves every `<w:hyperlink r:id>`
  to its real URL. Output HTML becomes
  `<a href="…" target="_blank" rel="noopener">…</a>`. Anchor-only
  links (`w:anchor`) render as `<a href="#anchor">`.
- **Embedded images ride along.** Every image relationship is read
  from `word/media/*`, base64-encoded and inserted as a data URI
  `<img>` where the `<w:drawing>` appears in the run stream. Supports
  PNG, JPEG, GIF, WebP, BMP, TIFF, SVG. Older `<w:pict>/<v:imagedata>`
  format is also honoured.
- **Numbered lists keep their numbering.** Parser reads
  `word/numbering.xml`, walks `w:num` → `w:abstractNum` → per-level
  `w:numFmt`, then decides `<ul>` (bullet) vs `<ol>` with the correct
  `list-style-type` (`decimal`, `lower-roman`, `upper-roman`,
  `lower-alpha`, `upper-alpha`). Consecutive list items with the same
  numId+ilvl group; a change of format closes and re-opens the list.
- **Import summary reveals what you're getting.** The 3-way chooser
  Alert now shows word / image / link counts, e.g.
  `Word .docx • 812 words • 3 images • 5 links`.

### Trade-offs / follow-ups
- Numbering is resolved at the paragraph's own level (`ilvl`), so
  nested outlines flatten into a single-level list until we surface
  multi-level rendering. Rare in imported user templates.
- Complex OOXML shapes / SmartArt still drop to plain paragraphs.

### Verified
Node E2E (esbuild-bundled) test builds a real .docx with hyperlink,
image, and bullet/decimal/upperRoman lists then feeds it into
`parseDocxFromArrayBuffer`. All 9 assertions pass:
h1, hyperlink target, image data URI, ul/ol structure,
upper-roman list-style-type, counts.

### Files
- Touched: `src/lib/docx-import.ts`, `src/lib/user-templates.ts`,
  `app/editor/[id].tsx`, `app/(tabs)/index.tsx`.



## Iteration — v5 wiring prep

Preparation only. No new tier is live yet. This iteration makes the
codebase tier-array driven so that when v5 (working name: **Publisher**)
ships, it's a one-line add to `TIER_ORDER`.

### What changed
- **`src/lib/tier.ts`** — canonical source. Exports `TIER_ORDER`,
  `BASELINE_TIER`, `PAID_TIERS`, `tierRank`, `tierMeets`, `nextTier`,
  `tierVersion` (derived `v{N}.00`), and `highestActiveTier(isActive)`
  helper for RevenueCat mapping. Includes an in-file block comment
  listing the exact three places a new tier needs a row plus commented
  scaffolding for a `"publisher"` slot.
- **`src/lib/iap.ts`** — `tierFromCustomerInfo` no longer hard-codes
  each tier; it iterates `TIER_ORDER` in reverse via `highestActiveTier`.
  `ENTITLEMENTS` and `PRODUCT_TO_TIER` maps carry a commented v5 row.
- **`src/lib/iap.mock.ts`** — `TIER_INFO` also carries a commented v5
  row; existing purchase/restore logic already walks `TIER_ORDER` via
  `indexOf`, so nothing else changes.
- **`src/components/paywall.tsx`** — hardcoded `["author","studio","carpet"]`
  is now `PAID_TIERS.map(...)`. `TIER_FEATURES`, `TIER_TAGLINE`, and
  `TIER_TEMPLATES` became `Partial<Record<Tier, …>>` with `?? []` /
  `?? ""` fallbacks so an unfilled v5 card still renders safely. The
  "owned" ladder is now a `tierRank` compare. Baseline card references
  `BASELINE_TIER` instead of literal "blueprint" / "v1.00".
- **`src/components/app-header.tsx`, `src/components/templates-picker.tsx`,
  `app/(tabs)/index.tsx`** — three private `TIER_VERSION` copies deleted;
  each screen now calls `tierVersion(t)` from `tier.ts`. Also fixed a
  latent bug in `app-header.tsx` where the map still referenced the
  pre-rename `"free"` key (would have shown `Ver. undefined`).
- **`src/lib/entitlements.ts`** — re-exports `tierVersion`,
  `BASELINE_TIER`, and `PAID_TIERS` for backwards-compat imports.

### To ship v5 later
1. Add `"publisher"` (or your final name) to the `Tier` union + append
   to `TIER_ORDER` in `tier.ts`.
2. Fill in the four commented rows: `TIER_INFO`, `ENTITLEMENTS`,
   `PRODUCT_TO_TIER`, and (optional but nice) `TIER_TAGLINE` +
   `TIER_TEMPLATES` in the paywall.
3. Register `my_escribe_engine_publisher` in App Store Connect + Google
   Play, and wire the RevenueCat entitlement.
4. Build & submit; every screen picks up the new tier automatically.

No test regressions expected — every consumer already used
`tierRank`/`tierMeets` for ordering. Lint clean; app boots to EULA
with the paywall preview correctly rendering "Blueprint · v1.00" via
the new central helper.



## Decisions parked for a future session

Not on the current build slate — captured here so the next agent (or
future you) doesn't lose the context.

### v5 tier — confirmed but not started
- **Name**: `Extant`
- **Price**: `$59.99` (one-time, +$20 over Carpet)
- **Version tag**: `v5.00` (auto-derived from TIER_ORDER position)
- **Product ID convention**: `my_escribe_engine_extant`
- **RC entitlement**: `extant_access`
- **Scaffolding**: commented rows already reserved in `tier.ts`,
  `iap.ts`, `iap.mock.ts`, and `paywall.tsx` — just uncomment when the
  paid product exists in the stores. See the block comment at the top
  of `tier.ts` for the full checklist.
- **No feature set decided yet.** During this session we sketched
  three shapes for what v5 could contain (see "v5 shape options" note
  below), but the user is not building any of it yet.

### 0.1 add-ons for v1-4 — parked
The eleven surface features we allocated across the current four tiers
are also NOT being built right now. When the user returns to them,
build in this order (small → large, so v1 users see fresh value first):

Blueprint / Author batch (~1 wk):
  Bookmarks → Cross-refs → Table of contents → Extended captions
  → Word-count stats → Per-doc PIN (Document protection)

Studio batch (~1 wk):
  Mail merge → Compare documents → ODT import

Carpet batch (~4-5 days):
  ODT export → Accessibility checker → Digital signatures

### v5 shape options (from this session, for reference)
Three shapes were discussed with the user. All are still on the
table when funding/time returns:

- **Option A** — 2-3 wk depth pass inside Documents: pagination
  platform + page/two-page/print-preview views + headers & footers +
  footnotes + DOCX export.
- **Option B1** — 4-6 wk "Word done properly": Option A + native
  Apple Pencil / S-Pen ink layer in the main editor + track changes
  + compare documents + sections & columns.
- **Option B2** — 4-6 wk suite kickoff: Option A + launch a second
  module (MEE Notes — freeform canvas, PDF annotation, backlinks,
  search over handwritten + typed content, leverages the existing
  handwriting native module).

Agent recommendation was B2 (starts the multi-module suite story).
User has NOT chosen; deferred until budget/time available.



## Planner tweaks — pending, not built

User confirmed **Path A** for Daily & Weekly Task Planner enhancements
but requested we hold execution until every template has been re-loaded.
Feature reserved for after the template-loading pass.

### Path A — ship after templates are all reloaded

Small popup helpers that write structured strings into planner cells.
No backend changes; pure editor UI.

- **Tap-forward popup**: opens when the caret enters a tap-forward cell.
  Fields: Name, Verb (free text — Meet / Collect / Sign / Read / Reply
  / …), Target Month, Target Day, Target Time-of-day (Morning /
  Afternoon / Evening), Target Category (Planned / Sundry).
  On confirm, writes into the cell as:
  `<Verb> <Name> → <Mon> · <Weekday> · <Time-of-day> · <Category>`

- **Expedited popup**: same shape, labelled "pulled from". Writes:
  `<Verb> <Name> ← from <Mon> · <Weekday> · <Time-of-day>`

- Discovery: an "Add as item" prompt appears when the cursor enters a
  tap-forward or expedited cell so the convention becomes the path of
  least resistance. Writers can still free-type.

Effort: ~2-4 hours of editor UI work. No API changes.

### Reserved for Extant (v5) — Path B + Search

Bigger cross-planner behaviours that earn their own release moment
under the $59.99 Extant tier:

- **Real `planner_items` collection** in the backend — id, planner_id,
  day, time, category, verb, name, target_planner_id, target_slot,
  origin_planner_id, origin_slot.
- **Cross-document auto-fill**: a tap-forward creates an item that is
  pre-inserted into the destination planner when it's opened / created
  next.
- **Expedited puller** picks a real future item and moves it back;
  mutual bookkeeping removes it from the source future planner.
- **Multi-filter Planner Search**: header pill opens a filter sheet —
  Category / Month / Day / Time / Verb / free-text; results tap-jump
  to the source cell. Works across every planner the writer owns.
- Because verbs are free strings, the "user-specific function category"
  is naturally infinite.

Estimated effort for the full v5 Planner package: ~1 week focused work.
Fits well with the wider Extant thesis of "offline planner suite."



## Template rename registry

When a template's display **name** changes in `backend/templates_data.py`,
run a full cross-device sweep — the paywall's `TIER_TEMPLATES` map hard-
codes those strings and will drift silently if left un-synced. Anywhere
else that reads templates goes through `api.listTemplates()`.

Renames applied during this template-reload pass:

| ID              | Old name                     | New name                        |
|-----------------|------------------------------|---------------------------------|
| calendar_dw     | Daily & Weekly Calendar      | Daily & Weekly Task Planner     |
| grant           | (paywall label: Grant / F.A.)| Grant or Funding Application    |

Cross-device sync sweep pattern:
```bash
grep -rn "OLD NAME" /app/frontend /app/backend /app/memory \
  --include="*.ts" --include="*.tsx" --include="*.py" --include="*.md"
```
All places found → update. Only in-app runtime read of the name comes
via the templates API — the frontend never bakes names into cache.

Integrity check any time templates change:
```python
# Compare backend TIER_TEMPLATES paywall labels vs backend truth.
# Every non-cover backend template name must appear in the paywall map.
```
Ran this after the current pass — all 17 non-cover templates line up.


## Paywall — Blueprint on the ladder (Sep 2026)

Blueprint ($9.99) is now rendered as the **first card in the tier
ladder**, not a separate "baseline included" box above it. Rationale:
writers arriving from the Trial Gate could not see Blueprint listed
alongside Author / Studio / Carpet — it was implicit, which made the
$9.99 starter tier invisible until they read the hint below the title.

Contract:
- `paywall.tsx` iterates `TIER_ORDER` (blueprint → carpet), not `PAID_TIERS`.
- Blueprint gets a green **STARTER** chip next to its version chip and
  its bullets come from the new `TIER_BASELINE_BULLETS` map (plain
  strings, since no FEATURE_LABEL entry maps to Blueprint — all
  feature-keys sit at Author or above).
- The old `baselineBox` styles remain in `StyleSheet` as
  `display: "none"` stubs so any external re-use keeps compiling.

## Paywall — grey-space overlay fix (Sep 2026)

Root cause of the persistent "grey band between tab bar and paywall
sheet": `TrialGate` mounts `<Paywall>` as a **sibling** of `children`
inside a `flex: 1` wrapper. The paywall's `backdrop` was `flex: 1`,
which under RN Flexbox meant the sheet was slotted BELOW the tabs
instead of overlaying them.

Fix (paywall.tsx `backdrop`):
```ts
...StyleSheet.absoluteFillObject,
backgroundColor: "rgba(0,0,0,0.45)",
justifyContent: "flex-end",
zIndex: 1000,
elevation: 1000,
```
Absolute fill guarantees the paywall covers its parent regardless of
whether it's rendered inline (TrialGate) or inside a `<Modal>` (Home
"See plans"). Elevation 1000 keeps it above the native Android tab bar.

## Home — "Start or Home?" chooser (Sep 2026)

Chooser modal now pops **once per cold app launch** rather than on
every `useFocusEffect` on Home. Guarded by a module-level flag in
`(tabs)/index.tsx` (`homeChoiceShownThisSession`). Reset only when the
JS bundle reloads (i.e. next cold start). This preserves the choice
without nagging writers who tab back to Home mid-session.

## Sep 2026 Flow Rebuild — Start → Versions → EULA → Tabs

Full teardown of the "TrialGate overlay + bottom-sheet Paywall" model
that caused the persistent grey-band bug. Every launch now lands on
the full-page `/start` screen; the paywall is a full-page route at
`/versions`; the EULA is only shown once the writer has committed to
a tier. No sheets, no overlays, no split-screen.

Routes:
| Route                    | Role                                           |
|--------------------------|------------------------------------------------|
| `/`                      | Redirect to `/start`                           |
| `/start`                 | Landing (logo + spiel + version), always full page |
| `/versions?firstRun=1`   | First-run tier picker (no back arrow)          |
| `/versions?firstRun=0`   | In-app tier picker (X close arrow)             |
| `/eula?mode=gate`        | First-run EULA — must scroll to bottom to accept |
| `/eula` (default view)   | Read-only EULA viewer (Settings / Start link)  |
| `/(tabs)`                | Home + everything else                         |

First-run flow: `/` → `/start` → tap "Next · Pick your version" →
`/versions?firstRun=1` → tap a card + "Buy $x.xx" or "Continue with
$tier" → `/eula?mode=gate` → scroll + Accept → `/(tabs)`.

Returning flow: `/` → `/start` (three pills: **Home** / **Versions**
/ **Close**). Close: short tap arms (3s auto-disarm), second tap
executes; long-press (450 ms) exits immediately on Android /
minimises on iOS.

Home now surfaces a **"Versions · $tier"** pill in the hero header;
tapping it routes to `/versions?firstRun=0`.

Retired:
- `TrialGate` component — shimmed to a no-op pass-through for backward
  compat with any lingering import.
- `Paywall` component — shimmed: when `visible` flips true it navigates
  to `/versions?firstRun=0` and immediately calls `onClose()`. Every
  caller (`documents.tsx`, `settings.tsx`, `environment.tsx`,
  `fonts.tsx`, `(tabs)/index.tsx`) continues to compile unchanged.
- `preview-limit.ts` — shimmed: `canOpenTemplate` always returns
  `{ allowed: true, consumesPreview: false }`. Higher-tier templates
  are simply not shown on Home now that every writer owns at least
  Blueprint at time of entry.
- `/onboarding` marketing tour — folded into the `/start` spiel card
  so the writer's first impression is a single, unified brand moment.

New file: `/app/frontend/app/versions.tsx` — replaces the bottom-sheet
paywall. Iterates `TIER_ORDER` (blueprint → carpet). CTA pill morphs:
- No selection → "Pick a version to continue" (disabled)
- Selected + owned → "Continue with $tier"
- Selected + not owned → "Buy $tier · $x.xx"

EULA post-accept now goes directly to `/(tabs)` — the onboarding tour
was folded into `/start`, so there's nothing to route to in between.

## Sep 2026 — Start / About Split (2×2 pill grid)

The marketing spiel has moved out of the Start screen. Start is now
the "brand moment" (logo + name + tagline + version + GCA credit +
EULA link) with a 2×2 pill grid at the base:

|            | Left        | Right   |
|------------|-------------|---------|
| **Top**    | Start       | About   |
| **Bottom** | Versions    | Exit    |

Behaviour:
- **Start** — the writing entry point. If `useLicense().hasLicense`
  is true, replaces the stack with `/(tabs)`. If false, pushes
  `/versions?firstRun=1` so the writer picks a tier before Home.
- **About** — new `/app/frontend/app/about.tsx` route. Static
  marketing copy (exact prose supplied by the user, verbatim) with
  four bullets, no CTAs.
- **Versions** — pushes `/versions?firstRun=<license-state>`.
- **Exit** — short tap arms (3s auto-disarm), second tap or long-press
  (450 ms) executes. Label reads "Exit" on Android/web, "Minimise" on
  iOS where Apple forbids programmatic exit.

The old "Home / Close" pair used previously is retired. All flow
routing still lands here via `/` → `/start`.

## Feb 2026 — Import Cover: real "paper" + visible page framing

The left-rail Import rail (`SelectionFormatter`) finally does what the
three position chips promise. `insertHtmlScript` was rewritten to use
DOM manipulation instead of `execCommand("insertHTML")`:

- **Under · As paper** — the picked Cover HTML is injected as a
  `.mee-paper-bg` layer (`position:absolute; inset:0; opacity:0.28;
  pointer-events:none; contenteditable=false`) *as the first child*
  of the contenteditable. A once-installed `<style
  id="mee-paper-stacking">` tag stacks every other direct child with
  `position:relative; z-index:1`, so body text reads cleanly on top.
  Picking a new cover with Under selected swaps the previous
  `.mee-paper-bg` in place.
- **Above · Prior page** — insert a visually-boxed
  `.mee-page-insert` (dashed border, min-height 900px, white bg,
  `page-break-after:always`) as the previous sibling of the direct
  editable-child containing the caret.
- **Below · Next page** — same box inserted as the next sibling,
  with `page-break-before:always` so printers also break there.

The chip hint for `same` was renamed from "Same page" to **"As
paper"** so the paper/background intent is obvious. Autosave fires via
a synthetic `input` event — the inserted DOM is persisted and
restored on reload.

## Feb 2026 — Import rail: thicker bar, 404 fix, paper strips text

Three follow-ups on the SelectionFormatter Import rail:

- **Thick scrollbar** — `scrollbar-overlay.tsx` now has a `thick`
  variant (track 18 px / thumb 12 px vs the global 10 / 6).
  `AppFlatList` exposes `thickScrollbar`. The Font, Size, and Import
  modals in the left rail all opt in — their lists are tight and the
  default thumb was easy to miss.
- **No more 404 on cover import** — `handlePickTemplate` no longer
  calls `/api/templates/{id}`. It looks up the HTML in the already
  cached `templates-full` response and routes through `onImportHtml`.
  One fewer round-trip, zero 404s.
- **Paper strips the cover's text** — the `where === "same"` branch
  of `insertHtmlScript` now walks the cover's DOM and removes every
  TEXT_NODE plus the common text-container tags (`<p>`, `<h1-6>`,
  `<li>`, `<ul>`, `<ol>`, `<a>`, `<blockquote>`, `<code>`, `<pre>`,
  `<strong>`, `<em>`, `<b>`, `<i>`, `<u>`, `<label>`, SVG `<text>`,
  SVG `<tspan>`). Decorative containers (`<div>`, `<section>`,
  `<svg>`, `<path>`, `<rect>`, `<img>`, …) survive, so the cover's
  design renders behind the user's own body text with no stray
  placeholder "Full Name" / "email@…" ghosting through.

## Feb 2026 — Tint picker, forward-nav arrow, bulk-delete, two paper bug fixes

### New
- **Paper tint picker** — a new "Paper tint" row in the left-rail
  SelectionFormatter opens a 3×4 grid of 12 brand swatches (sepia,
  indigo, navy, forest, teal, crimson, rose, amber, violet, slate,
  charcoal, mint) plus a "No tint" chip. The chosen colour is
  rendered as a `.mee-paper-tint` sibling of `.mee-paper-content`
  inside `.mee-paper-bg`, at `background-color:<col>; opacity:0.45;
  z-index:2`. Mix-blend-mode was tried first and dropped — Android
  System WebView ships it inconsistently and the writer saw nothing.
  A plain alpha wash renders identically on iOS, Android, and web.
  Tint survives cover swaps and reloads.
- **Forward-nav arrow** in `AppHeader` (every tab page). Powered by
  a module-level `nav-history.ts` store with `backStack` / `current`
  / `forwardStack`, driven by `usePathname` via a new
  `NavHistoryTracker` mounted at the root layout. `/editor/*` routes
  are deliberately ignored so hopping into docs doesn't pollute
  history. The arrow is disabled (opacity 0.35) until the writer
  taps back, then becomes tappable; a non-back navigation clears
  the forward stack.
- **Bulk delete on the project launcher** — the Home "My Templates"
  strip now has a Select pill. Tapping it swaps every row's
  file-text icon for a checkbox, replaces the Import/Select buttons
  with Delete N / Done, and lets the writer wipe multiple user
  templates in one Alert.alert confirm. Long-press single-delete
  still works outside selection mode.

### Fixes layered on top of the above
- **Import grid rendered empty inside the modal** — `AppFlatList`'s
  outer wrapper was always `flex:1` regardless of the caller's
  size hints, so a modal passing `style={{maxHeight:460}}` collapsed
  the wrapper to 0 (inner `flex:1` had no bound). The wrapper now
  hoists `height / maxHeight / minHeight / width / maxWidth / flex`
  from the caller's style via `StyleSheet.flatten`.
- **Paper tint invisible** — the paper layer was restructured so
  `.mee-paper-bg` is a full-opacity host and the dim lives on a new
  `.mee-paper-content` child. The tint is a plain 0.45-alpha wash,
  no mix-blend-mode. (See "Paper tint picker" above.)
- **Unescaped backticks in a comment inside `insertHtmlScript`'s
  template literal** — the two words "`.mee-paper-content`" and
  "`editable`" in doc comments terminated the outer template string,
  which the WebEditor wraps in `new Function(...)` with a silent
  try/catch. The surface symptom was "no paper appears, tint
  invisible". Comments switched to single quotes.

## Feb 2026 — Editor ⋮ becomes a focused File dropdown

The editor's top-right three-dots button (⋮) used to open the big
MoreOptionsModal with 15+ rows. It now opens the new
`FileOpsDropdown` — a compact anchored card (280 px wide, top-right)
with three primary rows and a thin footer:

- **Save as** → sub-view with PDF / HTML / Plain text / RTF (RTF
  shows a Studio lock chip when not entitled). Picking a format runs
  the editor's existing `exportDocument` pipeline, which writes the
  file and opens the native share-sheet; on both iOS and Android the
  writer taps "Save to Files" / "Save to Downloads" from that sheet.
- **Print** → fires `Print.printAsync({ html })` directly. Native
  OS print dialog lists every printer the device sees (AirPrint,
  cloud, USB).
- **Export** → same format sub-view, but the share-sheet dialog
  title is framed for sending to Mail / Messages / WhatsApp /
  AirDrop / etc. Same underlying `exportDocument`.
- **More tools…** footer re-opens the legacy MoreOptionsModal so
  Find & Replace, Spellcheck, Handwriting, Insert Image, Version
  History, Save as Template, Delete etc. are still one tap away. We
  bridge the two modals with a 50 ms setTimeout so the backdrops
  don't ghost on Android.

## Feb 2026 — Four refinements: Recent, Reveal, Strength, Hex

### Recent Exports Pill
`/src/lib/recent-exports.ts` is an AsyncStorage-backed MRU cache
(`mee.recent-exports.v1`) that keeps the last 5 `{format, mode}`
tuples. The FileOpsDropdown now renders a "RECENT" header + chip
strip above the FILE header when the writer has at least one prior
export. Each chip shows a save/share icon + the format badge and
re-runs the destination directly, skipping the sub-view. Capped at
3 visible, newest-first, deduped by format+mode.

### Save-as Reveal
`/src/components/toast.tsx` — a dependency-free animated pill that
auto-dismisses after ~3.2 s, mounts at `top: safe-area + 56` so it
doesn't collide with the editor toolbar. After every successful
Save/Export the editor fires `setToastMsg(\`Saved \${filename}\`)`
or `\`Exported \${filename}\`` so the writer sees exactly which file
landed on-device. Errors are also funnelled here on web because
`Alert.alert` is a no-op there.

### Tint Strength Slider
`/src/components/slider.tsx` — a tiny, dependency-free horizontal
slider (0–100, step 1). The Paper Tint picker now has a "Strength"
section with this slider labelled `Subtle · gentle brand hint →
Bold · heavy wash for pitch pages`. Dragging live-previews via
`onApplyPaperTint(color, strength)`. On release the final strength
is clamped to [0.05, 1] and re-applied so the DOM `opacity` reflects
the knob position. The picker no longer auto-closes on swatch tap so
writers can swatch → drag → swatch → drag without reopening.

### Custom Tint Picker
A new "Custom colour" section below the strength slider. A small
TextInput normalises typed values to `#RRGGBB` uppercase, strips
non-hex characters, and auto-prefixes `#`. An Apply button stays
disabled until the input matches `/^#([0-9A-F]{6}|[0-9A-F]{3})$/i`.
On apply the hex becomes `tintColor` and `onApplyPaperTint` fires at
the current strength.

### Supporting fixes
- `/src/lib/exporters.ts` is now web-safe: on `Platform.OS === 'web'`
  it mints a `Blob` + `URL.createObjectURL` and dispatches a
  synthetic anchor click to trigger a browser download. PDF on web
  opens a new window with the printable HTML and triggers
  `window.print()` so the writer can "Save as PDF". `Sharing.shareAsync`
  is wrapped in try/catch and skipped on web.
- `editor/[id].tsx` SaveAs duplicate + Delete mutations now use the
  correct identifiers (`id as string`, `qc`) — fixes a pre-existing
  ReferenceError that was present before this iteration.
- `slider.tsx` guards against non-finite `locationX` from RN-Web
  mouse-driven responder events so the slider never writes `NaN`
  into state.

## Iteration 28-29 — Left-rail editor audit (4 tiers × 5 functions)

### Problem
Cumulative audit of the editor's "Aa" left-rail SelectionFormatter
revealed systemic defects: no tier gating on Font/Cover/Monogram
pickers, broken Monogram Paper visibility, missing custom-font
upload (Carpet feature declared but not plumbed), unloaded font
previews, no current-family highlight.

### Fixes shipped
- **Monogram Paper rail** now visible on first panel-expand — the
  `templatesQuery` is enabled when `expanded` instead of
  `openMenu === "import"`.
- **Font picker** now sources all 74 fonts from the backend
  `/api/fonts` catalog (with FONT_CATALOG as in-flight fallback).
  Rows above the writer's effective tier show a `LOCK` chip and
  route taps to `/versions?highlight=<tier>`. Rows preload in
  chunks of 6 so each row renders in its own typeface. Current
  family is highlighted with a check mark.
- **Carpet custom-font upload** is now a real feature:
  - `/app/frontend/src/lib/custom-fonts.ts` — CRUD + `useCustomFonts`
    hook, backed by expo-document-picker + expo-file-system + expo-font.
  - `+ Upload a .ttf / .otf` row at the top of the Font modal, gated
    by `custom_font_upload` entitlement.
  - Uploaded fonts persist in AsyncStorage, are re-registered on app
    boot via `ensureCustomFontsLoaded`, and are injected into the
    editor WebView via a `@font-face` rule pointing at the local URI.
  - Long-press a custom font row to delete it (destructive confirm).
- **Cover/Body Import** grid now shows `LOCK` chips on above-tier
  templates and routes taps to the paywall.
- **Monogram** grid now shows `LOCK` chips on above-tier motifs
  (code path parity with Import; current seed data is Blueprint-only
  so this is latent but ready).
- `fontFamilyScript` extended with an optional `customFontUri`
  parameter so the WebView can render writer-uploaded families
  via a `@font-face` injection instead of a Google Fonts link.
- `applyFontToSurface` on the editor screen also routes custom
  fonts through the `@font-face` path.

### Verified by testing agent (iteration 29)
- 74 font rows at every tier, with lock-chip counts matching
  tier gating (BP:45, Author:30, Studio:15, Carpet:0).
- Upload row gated/unlocked correctly per tier.
- Tap-to-paywall routing works for locked rows / tiles.

## Session update — 2026-10 covers overhaul + Logo brand kit

### Covers — bolder design & maximum variety
- **Palette overhaul** (`cover_templates_generated.py`): the six muted
  palettes are replaced by six bold high-contrast palettes
  (Ink & Fire, Cobalt & Mustard, Oxblood & Rose, Emerald & Brass,
  Chalk & Magma, Peacock & Coral) + a Monochrome mono-only palette
  (Noir & Chalk).
- **Palette shuffle matrix**: each theme uses a unique cyclic ordering
  of the six palettes so the same slot across themes never repeats a
  palette. Pitch Deck gets a bespoke order.
- **9 signature-style pool** (`SIGNATURE_POOL`): right-bar, top-band,
  TR-wedge, perimeter frame + fleurons, bottom swoosh, left-bar,
  BL-wedge, vertical swoosh, diagonal slash. Signatures are chosen
  per cover via `(palette_idx + theme_idx × 2) mod 9`, giving every
  cover a unique (palette, signature) pair.
- **Monograms**: palette shuffle also applied (stride-2 cyclic) so no
  monogram slot repeats a palette either. Opacity dropped back to
  0.22-0.46 and strokes to ~1.3-1.6× so motifs read as subtle
  watermarks rather than foreground.
- **Preview Gallery backgrounds** switched to pure white; monogram
  paper is also white so each pattern pops.

### Brand Kit — Logo upload
- `/app/frontend/src/lib/brand-kit.ts` — pick, persist, and generate
  HTML for a logo image. Uses `expo-image-picker` (PNG/JPG/WEBP/HEIC)
  + `expo-file-system` for persistence. Permissions handled
  contextually with graceful fallback to Open Settings.
- `/app/frontend/src/components/editor/logo-picker-modal.tsx` —
  modal with:
  - Preview tile + "Choose file" / "Replace" button
  - Position chips: Top-left · Top-center · Top-right
  - Size chips: Small (80px) · Medium (120px) · Large (180px)
  - "Save as brand kit default" toggle (persists via AsyncStorage)
  - "Insert on page" action
- A new **Logo** row in the editor's left SelectionFormatter rail
  opens the modal. On insert, the logo is inlined as a base64 data
  URI inside a positioned `<div><img/></div>` snippet and dropped
  into the document via the existing `onImportHtml` plumbing.
- iOS `NSPhotoLibraryUsageDescription` + `expo-image-picker` plugin
  config added to `app.json`.
- 100% offline — logo bytes live in the app documents directory and
  the inserted HTML is self-contained.

### SALIHUB — Space game (SVG tech demo)
- Swapped `@shopify/react-native-skia` out of the Space render path.
  The Skia Web `PathBuilder` crash on Expo 58 made the preview
  unusable, so the game now renders with `react-native-svg` + a
  plain JS RAF game loop. Identical code path on web + native.
- `/app/frontend/src/games/space/space.tsx` — thin pass-through
  (no WASM boot step anymore).
- `/app/frontend/src/games/space/space-canvas.tsx` — SVG surface:
  - 60-dot parallax starfield across 3 depth layers.
  - Ship (triangle) steered by MGC: PITCH → climb/dive,
    BANK → drift + rotation, THROTTLE → world scroll speed,
    DIR → forward / neutral (crawl) / reverse.
  - Collectible cyan "inkwell stars" spawn every ~0.85s, worth
    +1 SCORE.
  - Rocky asteroids spawn every ~2.2s, cost 1 LIFE on contact
    with a ~1.1s post-hit invulnerability (blink).
  - SCORE + LIVES publish to MGC's top HUD via `useMGC().setHud`.
  - Game Over card with Replay button when lives hit 0.
  - Spawning pauses in neutral / reverse so the field doesn't flood.
- `@shopify/react-native-skia` stays installed for later SALIHUB
  games that may want it on native; the WASM / `WithSkiaWeb` plumbing
  is gone from the Space path.

### SALIHUB Space — Round 1 cockpit + level scaffolding
- **Exterior ship art** `src/games/space/ship-hero.tsx`: "MEE-1 Pelerin"
  single-seat recon vessel, pure SVG. Rendered on the Space start
  screen in place of the generic glyph.
- **Interior cockpit** `src/games/space/cockpit.tsx`: first-person
  canopy frame + dashboard overlay (pointerEvents none so MGC
  sliders still catch gestures). Includes two gauges (ALT + O₂),
  centered throttle lamp bar + MEE-1 nameplate, personal touches
  (polaroid, "FLY SAFE — Sal ♥" sticky note, coffee-mug ring), and
  the earth-headed bobblehead that sways on an Animated loop. O₂
  lamp pulses red when `oxygenAlarm > 0`.
- **View toggle**: exterior hero on `/salihub/space`, interior
  cockpit the whole time on `/salihub/space/play`.
- **9-level script** `src/games/space/levels.ts`:
  - L1 Launch, L2 Orbit, L3 Asteroid Field, L4 Satellites,
    L5 Hitchhiker, L6 Twin Tagons, L7 Quasar Pass, L8 Wreckage,
    L9 Event Horizon.
  - Each level carries `startThrottle`, `scoreRate`, sky colours,
    sprite budgets (asteroidLarge / asteroidSmall / satellite /
    debris / inkwell), and an intro blurb.
  - Round 1 ships: countdown/launch art, themed backgrounds
    (earth crescent, quasar radial, black hole + accretion ring),
    sprite spawner for all five kinds, per-level score rate, and
    auto-advance every ~22s so progression is testable.
  - Round 2 will land: L2 coord-lock challenge (5s timer, fatal
    error flag), L5/L6 creature drill + oxygen leak mechanic,
    L7 random quasar bursts, L9 gravity pull.
- **Throttle floor** `throttleFloor(n)` = previous level's
  `startThrottle`; every tick the game clamps raw MGC throttle to
  this floor. Below-floor attempts fire `beep-alert` + flash a
  "THROTTLE FLOOR" lamp in the cockpit (at most once every 0.9s).
- **Audio** `src/games/space/beeps.ts`: 4 tiny WAV beeps bundled
  at `assets/sounds/beep-*.wav` played through `expo-audio`:
  alert (throttle floor), warn (life lost), chime (score / coord
  lock / level up), launch (lift-off).
- **MGC HUD sync**: MGCGameRef now exposes `setLevel(n)` so
  per-game progression stories can override the top strip; Space
  pushes its current level every time it advances.
- **Debug jump**: long-press `DBG ▸ Lx` / `DBG ◂ Lx` to step
  between levels while balancing art and sprite density.

### SALIHUB Space — Round 2 scripted mechanics
- **Launch rumble** `space-canvas.tsx`: the whole cockpit frame
  (SVG + overlay) shakes for the first ~2s of ignition (full
  amplitude), then decays over the remaining tail. On native,
  `hapticSelection()` fires ~8×/s during the rumble window so the
  phone actually trembles.
- **L2 coord-lock challenge**: MEE AI modal ("Lock Earth
  coordinates?") opens on arrival at L2 with a 5s countdown and
  two buttons (DISMISS / LOCK IT). Dismissing arms a fatal
  navigation error that detonates on arrival at L8 (mission end:
  "Navigation lost — Earth coordinates unset."). Locking it pays a
  +12 score bonus.
- **L5 / L6 creature drill + oxygen leak**: One tagon on L5
  (threshold 1.0), two tagons on L6 (threshold 1.6, after a ~6s
  debris window). While creatures are on the hull, O₂ leaks at
  ~5.5%/s per creature; refills automatically once shaken loose.
  Shake-energy builds from |Δpitch| + |Δbank| with a decay, hits
  threshold → creatures fly off, player gets a +20 score bump.
  Oxygen reaching 0 ends the mission. Auto-advance is held until
  creatures are gone so the drill plays out in full.
- **L7 quasar bursts**: Every ~3.5s a cluster of 3 energy
  projectiles fires from the upper-right quasar, each triggers a
  short visual rumble (~3px for 0.4s). Hits cost a life and grant
  invulnerability for 1.2s.
- **L9 gravity pull** (final balanced version, Jun 2026): Ship spawns
  at `(0.2, 0.35)` on L9 entry. BH sits at `(0.72, 0.5)` with horizon
  radius `0.08`. Gravity uses a softened 1/d² pull capped at
  `BH_PULL_MAX` (0.2 u/s) and ramped in over `BH_RAMP_SEC` (4s).
  Resist comes from throttle ABOVE the level's throttle floor
  (so passive flight = no resist = certain horizon crossing),
  scaled by `BH_RESIST_STRENGTH` (0.38). Full-throttle beats the
  pull cap so the player can survive. Each surviving tick pays
  `L9_BONUS_PER_SEC × throttle`. Crossing the horizon triggers
  "Crossed the event horizon." Mission Replay card now also
  shows "EVENT HORIZON xx% into the well" where 100% = crossed,
  0% = never left entry distance.
- **Mechanic banner**: Centered orange chip that flashes for 1.6s
  when a new mechanic kicks in — "COORD LOCK" (L2), "OXYGEN LEAK"
  (L5), "TWIN HITCHHIKERS" (L6 after the 6s delay), "QUASAR"
  (L7), "GRAVITY PULL" (L9). Sits above all overlays via
  zIndex/elevation.
- **Haptics** `src/games/space/haptics.ts`: new helper that pipes
  beep calls to `expo-haptics` on native (light/medium/heavy +
  warn/error/success + selection). Web is a no-op. Every existing
  `beeps.play(...)` call site now fires an appropriate haptic
  pulse automatically.

### SALIHUB — Air game (second shipped doodle, Jun 2026)
- **Slot**: SALIHUB letter `A`, slug `air`, tier `blueprint` (second
  free game alongside Space on day one).
- **Files**: `/src/games/air/` — `levels.ts`, `air-canvas.tsx`,
  `cockpit-view.tsx`, `jet-hero.tsx`, `game-over-card.tsx`,
  `highscores.ts`, `air.tsx` (public entry). Reuses Space's
  `beeps.ts` and `haptics.ts` as-is.
- **Registry change**: `A` flipped from `status: "reserved"` to
  `status: "ready"`; tagline + hero copy rewritten for the jet.
- **Play route**: `app/salihub/[slug]/play.tsx` now dispatches
  `space → SpaceGame`, `air → AirGame`, everything else falls
  back to the MGC debug surface.
- **Control mapping (MGC defaults)**:
  * Left cluster = PITCH (vertical bipolar) + level +/- buttons.
  * Right cluster = THROTTLE (vertical 0..1) + fwd/rev buttons.
  * Both BANK bars act as the rudder pedals (yaw / heading), not
    ailerons. Rudder trim is surfaced in the cockpit panel.
  * Hand-swap gesture inherited from MGC (double-tap both bank bars
    twice within 1.5s).
- **Views**:
  * Cockpit-first by default — canopy frame + top SPD/ALT/HDG
    strip, dashboard panel with ADI, airspeed + altitude tapes,
    rudder trim, PITCH / THROTTLE plates, a tiny **vintage airship
    model** on the glare shield, an **N-MEE** tail-number decal,
    and a faded **coffee-ring smudge** near the throttle quadrant.
  * **EXTERIOR / COCKPIT toggle** in the top-right flips to a
    chase-cam that renders the `JetHero` SVG tracking the plane's
    world X.
- **Scoring philosophy**:
  * Each level's `startThrottle` is also the floor for every
    subsequent level. Dragging below the floor triggers an
    audible `alert` beep and **clamps** the throttle (banner
    "THROTTLE FLOOR · STUCK AT LEVEL MINIMUM").
  * Points/sec scale with `scoreRate × airspeed`.
  * L3 pays a graze bonus when altitude < 0.18 (valley hug).
  * L4 pays a graze bonus when distance-to-wall < 0.15 (canyon
    hug); grazes < 0.02 crash.
  * L9 pays a flat time-survived bonus on top of the per-tick rate.
- **Level script** (all 9 shipped):
  * **L1 Takeoff**: 5-second auto-climb to a baseline altitude.
    Pitch / throttle are temporarily auto-driven; floor enforcement
    kicks in after the takeoff window closes.
  * **L2 Airfield Circuits**: 3-second grace, then ATC prompt
    "Lock airfield coordinates?" with YES/NO buttons and a 5s
    window. YES = +40 score + "Locked airfield coords" best-moment
    + chime. NO/ignored = armed fatal `NAV FAULT · BASE UNFINDABLE`
    that fires on arrival at L8.
  * **L3 Valley Run**: ground band renders; low altitude pays a
    per-tick bonus; sparse birds.
  * **L4 Canyon Pass**: left + right canyon walls at x=0.2 / 0.8;
    wall grazing pays, grazing < 0.02 crashes.
  * **L5 eWar Lockon**: jammer latches at ~1.5s; writer must
    wiggle PITCH + BANK (rudder) to build a shake-meter past
    `JAMMER_SHAKE_THRESHOLD = 1.4`; success pays +60 score and
    a "Shook the jammer loose" best-moment.
  * **L6 Bird Strike**: at ~3s, engine health drops to 0.55 and
    6 birds spawn. Engine auto-repairs at +1.5% / sec. Airspeed
    is capped by engine health.
  * **L7 Dogfight**: single drone (0.6/s) + tracer fire (1.3/s).
  * **L8 Tag Team**: second drone + mayday prompt ("MAYDAY
    recommended. Return to base?"); if L2 coord-lock was skipped,
    the fatal nav error fires here.
  * **L9 Swarm**: drone + tracer density ramps with elapsed time;
    flat +6 pts/sec survival bonus; levels auto-complete on
    LEVEL_DURATION expiry → "Debrief: You outflew the swarm."
- **Mission recap** (`game-over-card.tsx`): final score, reached
  level, local leaderboard slot (`★ NEW PERSONAL BEST` when rank 1),
  best moments (up to 3), per-level breakdown (score / drones
  evaded / seconds).
- **High scores** (`highscores.ts`): offline-first, AsyncStorage
  under `mee.air.scores.v1`, cap 10 runs, same shape as Space.
  Start screen renders top-3 above the Play button when runs exist.
- **Audio**: reuses Space's `beeps.ts` (`alert` / `warn` / `chime`
  / `launch`). Future pass: ATC-flavoured samples for the L1
  tower-clearance line and the L8 mayday callout.

### SALIHUB — Interest picker + permanent pick slots (Jun 2026)
- **Tier-agnostic by design**: every doodle is pickable at every
  tier. The `tier` field on each `SaliGame` is kept for future
  reporting but is NOT a gate — writers pick purely on interest.
  Tier controls only *how many* picks a writer gets:
  2 at V.1 Blueprint, +1 per paid tier (3 Author / 4 Studio /
  5 Carpet; future 6 Extant / 7 Terra).
- **Marketing copy** (SALIHUB landing hero): "A pocket of
  low-stakes play for the gaps between paragraphs. Click on a pie
  slice for a description, then select the 2 actual tabs below it
  for the doodles that you want to permanently choose as your
  first 2 games (Blueprint), or the next level games (opening at
  1 more for each current level of Author, Studio, and Carpet),
  depending on your level or tier."
- **Descriptions are the interest test**: every game's `hero`
  field is a single short sentence (no verbose language) so a
  writer can scan the seven and pick on gut. Current copy:
  Space — zero-gravity survival through asteroid belts / event
  horizons / hazards; Air — survival through daring acrobatics,
  airborne threats, technical issues; Land — racing with
  treacherous tracks + competitors; Innards — exploratory pill-cam
  tour down the bio corridor; High Seas — surf war as turf war,
  survival for high score; Underwater — survival amongst ocean
  predators + deep-sea dangers; Bonus — reserved category for now.
- **Descriptor popup**: tapping any pie slice raises a compact
  card anchored to the top-right of the wheel showing the game's
  letter badge, title, tagline, the short interest-picker line,
  and a context CTA — "Play" for already-picked games, "Lock into
  a slot" for unpicked games when a slot is available, or an
  "All your pick slots are full" line otherwise. Tapping the same
  slice again, another slice, or the ✕ dismisses the card.
- **Pick slots row**: below the wheel, N slot cards where
  N = 2 + tierRank(effectiveTier). With a slice selected, empty
  slots arm with a brand outline and "Tap to lock" label; tapping
  fires a native `Alert.alert` confirm ("Lock in this pick? ...
  permanent"), and on Confirm the slug is appended to the picks
  array and persisted. Tapping a filled slot opens that game's
  start screen — picked = Play gate from SALIHUB.
- **Permanence**: picks are truly immutable. The `useSalihubPicks`
  hook (`/app/frontend/src/lib/salihub-picks.ts`, AsyncStorage key
  `salihub.picks.v1`) exposes `picks`, `slotCount`, `isPicked`,
  `canPick`, and `lockIn`, but intentionally no `remove` or
  `replace` surface. Future-tier upgrades add new slots without
  disturbing locked ones.
- **Hub centre shows pick progress** ("N/M PICKED") to mirror the
  slots-row counter above the pie.


### SALIHUB — High Seas Phase A visuals + global Forgiveness (Jun 2026)

- **BoatHero** (`/app/frontend/src/games/high-seas/boat-hero.tsx`) —
  static SVG hero of a cigar-hulled offshore racer with four
  outboard motors on the transom, bow spray, trailing wake,
  windshield silhouette with goggled driver, accent-coloured
  racing stripe, and an "H / 07" sponsor badge. Signature
  dashboard trinket (ship-in-a-bottle) lives in the cockpit view.
- **CockpitView** (`/app/frontend/src/games/high-seas/cockpit-view.tsx`) —
  driver's POV for the game loop. Three-spoke wheel rotates with
  bank, two gauges (knots + throttle), four engine tell-tales
  (M1-M4) mirror the outboards, horizon rocks with bank, and a
  4-mast ship-in-a-bottle centres the dashboard. Bottle tilts at
  half the bank gain and masts bob with pitch so it reads as a
  weighted souvenir. HUD surfaces lives as heart pips (only when
  `maxLives > 1`, i.e. High forgiveness).
- **Forgiveness dial (global)** — new `useForgiveness(slug)` and
  `useGlobalForgiveness(slugs)` hooks in
  `/app/frontend/src/lib/forgiveness.ts`. Per-slug modes persist
  under AsyncStorage key `salihub.forgiveness.v1`; default is
  `"high"` (3 lives with crash forgiveness). `"low"` → 1 life /
  instant game-over. A tiny pub/sub store keeps the hub toggle and
  every per-game screen in sync in the same tick.
- **UI surface**: shared `<ForgivenessToggle />` component in
  `/app/frontend/src/components/forgiveness-toggle.tsx`, used in
  two places per the user's spec:
  1. SALIHUB hub (`/app/frontend/app/salihub/index.tsx`) — a
     "FORGIVENESS · EVERY GAME" block beneath the pick-slots row.
     Flipping it writes the same mode to every one of the seven
     slugs; if per-game overrides diverge the block paints a
     "Mixed — tap a side to set every game" chip.
  2. Each game start screen (`/app/frontend/app/salihub/[slug]/index.tsx`)
     — a per-game override card above the Play button so writers
     can tune one doodle harder or softer than the global default.
- **Games consume the setting at run start** via
  `readForgivenessFor(slug)` + `livesForMode(mode)`; wiring into
  each game's game-loop lives in Phase B of each game.
- **Hero wiring**: the `/salihub/high-seas` start screen now
  renders `BoatHero` (previously showed a plain emoji glyph) with
  the game's teal accent, matching the shipped Land / Air /
  Innards heroes.

## Innards refactor — Esophagus scene extracted (Nov 2026)
- Split `innards-canvas.tsx` into smaller files as part of the P2
  maintainability pass. Latest cuts:
  - **New:** `/app/frontend/src/games/innards/esophagus-scene.tsx`
    (259 lines) — self-contained SVG scene (concentric peristaltic
    rings, mucus droplets, uvula fade, water-surge cascade).
  - **New:** `/app/frontend/src/games/innards/scene-router.tsx`
    (181 lines) — pure dispatch that replaces the 95-line inline
    `level ===` ternary in the main canvas.
  - **Trimmed:** `innards-canvas.tsx` from **1438 → ~1130 lines**
    (−300). Dead `react-native-svg` imports removed; no new lint or
    bundler errors.

## Throttle-floor brief (first-launch gate) — All 6 games
- Added `/app/frontend/src/games/common/throttle-floor-brief.tsx`
  — a reusable `<Modal>`-based overlay shown the first time a writer
  opens any SALIHUB doodle. Explains the shared MGC rule: the
  vehicle is always moving; releasing the throttle only drops to
  the current level's floor, never zero.
- Persisted per-slug in AsyncStorage (`mee.brief.throttle-floor.v1.<slug>`),
  so each game teaches itself exactly once.
- Each game canvas gates its tick loop on a `briefingPendingRef`
  so no countdown / cradle / launch sequence runs behind the
  overlay. Space's launch useEffect lists `briefingPending` in
  its deps so the T−5 countdown kicks in the moment the writer
  dismisses the brief.
- Per-game copy:
  | Game | Vehicle | CTA | Accent |
  |---|---|---|---|
  | Space | shuttle | LAUNCH | #1E1B4B |
  | Air | jet | TAKE OFF | #0369A1 |
  | Land | racecar | DRIVE | #15803D |
  | Innards | pill-cam | SWALLOW | #B45309 |
  | High Seas | boat | CAST OFF | #0F766E |
  | Underwater | sub | DIVE | #0EA5E9 |

## High Seas — Victory Ribbon (new #1 celebration)
- Added `/app/frontend/src/games/high-seas/victory-ribbon.tsx` —
  replaces the static "🏆 NEW LOCAL RECORD" badge in the Race
  Debrief with an animated cradle (±3° rock), pulsing gold glow,
  delayed-fade sparkle row, and a "Previous best: X" caption so
  the writer sees exactly what they just beat. Pure RN `Animated`
  (no Reanimated dep) to stay cheap on low-end devices.

## Game 7 — Baby Basha Germ (seventh & final SALIHUB doodle)
- Flipped the B-slot from "Reserved" to **"Baby Basha Germ"** —
  a toddler-vs-germs platformer-basher adapted to the MGC console:
  - **BANK** slides a bash crosshair across the room floor.
  - **THROTTLE** winds the plush rattle. Crossing `BASH_TRIGGER`
    (0.80) fires a bash at the crosshair; throttle must drop back
    under `BASH_REARM` (0.55) before the next bash arms.
  - **PITCH** hops the toddler between crib tiers on L2+.
- 9-level ladder (per SALIHUB uniform-ladder rule):
  - **Nursery (L1-L3, fully playable)**: Playmat → Crib Climb → the
    Dust Bunny King boss with an "inhale pause" vulnerability window.
  - **Kitchen (L4-L6)** and **Bathroom/Finale (L7-L9)** scaffold the
    same core loop with placeholder germ pools and themed paper
    colours; zone-specific bosses (Sir Spills-a-Lot, Grime Reaper,
    Lord Influenza) ship in follow-up passes.
- Cleanliness Multiplier climbs on consecutive bashes, decays after
  `COMBO_DECAY_SEC` idle, and resets on a whiff or sneeze hit.
- Full debrief card (`game-over-card.tsx`) with score, peak combo,
  germs bashed, per-level breakdown, and the "🍼 NEW LOCAL #1 —
  SIPPY CUP" badge when the run beats the previous best.
- Throttle-floor brief + forgiveness toggle wired alongside the
  other six games. Registry tier bumped to V.6 Terra (allow-through
  in preview; real tier gate flips on when V6 ships).
- Not shipping in this pass (deferred to a later session):
  Toybox Upgrade Shop, Naptime Rush fever mode, bathroom-zone
  bosses, and the Backyard zone's L10-L12 expansion back to the
  full 12-room spec.

## Baby Basha Germ — Kitchen zone shipped (L4-L6)
- **L4 Highchair Heights** — Crumb Creep germs bounce in sine-arc
  hops across the floor (`CRUMB_HOP_HEIGHT` 46px, `CRUMB_HOP_PERIOD`
  0.9s). Bash hit test now uses an elliptical model (horiz < radius,
  vert < radius beyond a 60px slack band) so the writer can swat
  germs mid-hop with pure lateral aiming.
- **L5 Countertop Chaos** — 35% chance per spawn to roll a Spill
  Slime that bobs vertically (`SPILL_BOB_AMP` 14px). Bashing a
  Spill Slime spawns two fast Spill Mini fragments that scatter
  left and right — writer must chase both splits to keep the combo
  alive and clear the count.
- **L6 Sir Spills-a-Lot** — yellow gelatinous puddle with a sticky-
  jam swirl and 8 HP pips. Always damageable, but each hit sheds a
  Crumb Creep minion with a 4-second heal timer; if the crumb
  survives it flies back to the boss and heals +1 HP (brief
  flashes "REABSORBED · boss healed"). Writer must bash the body
  AND clear the crumbs before they fly home.
- Per-germ art landed inline in `GermGlyph` (crumb cracker-chunk
  with angry eyes, green spill slime with drip, tiny bubbly
  mini-slime). Sir Spills gets its own branch in the boss renderer.
- Refactor: factored a `damageBoss()` helper so both the inhale-
  window path (Dust Bunny King) and the always-on path (Sir Spills)
  share the K.O. + clear-bonus + advance side-effects.

## Baby Basha Germ — Bathroom zone + Shop + Naptime Rush
### Bathroom zone (L7-L9)
- **L7 Bathmat Rapids** — pure Soap Scum skater lane. New germ
  kind `soap-scum` has 3× the dust-mite speed with a long-oval
  glyph and speed trails trailing opposite its travel vector.
  Pure speed-aiming practice.
- **L8 Towel Rack Ascent** — armored **Mold Spores** share the
  room with soap scum skaters (55/45 roll). Mold spores spawn with
  3 HP; the glyph reveals crack lines as the shell cracks
  (0 cracks → 1 → 2 → gone), teaching the rapid multi-tap rhythm.
- **L9 Grime Reaper** — brand-new boss type. Hides inside a **soap-
  bubble shield** with its own HP bar (`REAPER_SHIELD_HP` = 3).
  Taps on the bubble crack the shield; cracking it opens a 2.4s
  "exposed" window where the crown turns gold and damages the
  Reaper for 1 HP per hit. After the window the shield reforms
  over 1.2s and the writer starts the crack cycle again. Full
  K.O. at 10 crown taps across multiple expose windows.
- `BossState.phase` widened to include `shielded` / `exposed` /
  `reforming`. New `shieldHp` field on the boss state tracks the
  bubble HP.

### Toybox Upgrade Shop
- New component `/app/frontend/src/games/bonus/toybox-shop.tsx` —
  purple-accented Modal that opens between every cleared level
  (gates the game loop automatically via `shopOpen` flag).
- Four upgrades per the owner spec, each with three cost tiers:
  - **Plush Rattle Weight** (500 / 1500 / 4000) → +1 bash damage
    per tier. Cracks armored germs in fewer taps.
  - **Shockwave Radius** (750 / 2000 / 5000) → +10 px bash radius
    per tier. Lets one swing catch clustered germs.
  - **Bouncy Diaper** (600 / 1800 / 4500) → bigger hops (placeholder
    multiplier — kicks in once L2/L4 platform tiering lands).
  - **Sanitizer Aura** (1000 / 2500 / 6000) → +0.8s combo decay
    window per tier, extending the Cleanliness Multiplier grace.
- Score serves as the wallet; buying deducts the next-tier cost
  from the running score.

### Naptime Rush (fever mode)
- Vertical meter on the left edge. Fills on every germ (+1) and
  every boss hit (+3). At `RUSH_CHARGE_FULL` (60) it auto-triggers.
- 5-second invincible phase: every germ on screen is auto-smashed
  one-per-frame for a "cleanse wave" visual, each counts at
  3× multiplier and increments the germ counter so clearing a
  level IN Rush is possible. Writer is invulnerable to sneeze
  damage for the whole duration.
- "NAPTIME RUSH · x3 · invincible!" brief flashes at trigger;
  "NAPTIME OVER" flashes as the phase ends and the meter resets
  to zero.
- Boss hits charge the meter three times faster so it's a real
  reward during the L3/L6/L9 fights.

## Baby Basha Germ — Fever visuals + Combo milestones
### Shockwave bursts
- Added a transient `Shockwave` ref list — each entry is an
  expanding SVG ring + soft inner fill that lives for
  `SHOCKWAVE_LIFETIME_SEC` (0.55s) and grows to
  `SHOCKWAVE_MAX_RADIUS` (72px).
- During **Naptime Rush** every auto-smashed germ drops a pink or
  amber burst at its last position, turning the "cleanse wave"
  copy into an actual on-screen chain reaction.
- **Milestone celebrations** spawn one big burst in the matching
  medal colour at the toddler's feet so writers see a visible
  fanfare the moment they hit x5 / x8 / x10.
- The burst list is capped at 24 entries so a Rush full of germs
  can't flood the renderer.

### Combo milestones (Bronze → Gold → Platinum)
- Three milestones fire exactly once per run, each awarding a
  score bonus and lighting up a HUD pip:
  | Combo | Milestone | Bonus | Emoji |
  |---|---|---|---|
  | x5 | Bronze Pacifier | +200 | 🏅 |
  | x8 | Gold Rattle | +500 | 🥇 |
  | x10 | Platinum Sippy Cup | +1200 | 🏆 |
- Milestones stack with the normal per-germ scoring, so a clean
  x10 chain pays 200 + 500 + 1200 = 1900 bonus on top of the
  base score. Pips light up on the right-hand side of the HUD
  (filled badge + brightened emoji + dark text).
- A banner reading e.g. "🏆 PLATINUM SIPPY CUP · +1200" flashes
  for 1.8s at the top of the room.
- Both the check + award logic live in `checkMilestones`, called
  from every place the combo bumps (standard bash + boss hit), so
  the rewards fire the instant the combo threshold is crossed.

## Baby Basha Germ — Trophies in debrief + Rush charge hint
### Shared milestone module
- Extracted the Bronze / Gold / Platinum milestone definitions out
  of `bonus-canvas.tsx` into a new `/app/frontend/src/games/bonus/
  milestones.ts` module so the game-over card can reuse the same
  thresholds, emojis, medal colours and bonus amounts the gameplay
  loop awards.
- `BBGRecap.milestones: MilestoneKey[]` carries the earned badges
  from `endRun()` into the debrief. The canvas populates this from
  `milestonesHitRef.current` at game-over time.

### Trophy row in debrief
- New "Trophies" section in `game-over-card.tsx` with three pills
  side-by-side. Earned trophies render in their medal colour with
  the emoji at full opacity; unearned pills show a desaturated
  emoji and the threshold is listed anyway so writers see what
  they missed and what it would have paid out.
- Each pill shows `label` / `x{threshold} · +{bonus}` on two lines.

### Rush charge hint (imminent-nap pulse)
- Added an `Animated.View` ring behind the 💤 meter that pulses
  between `scale: 1 → 1.18` and `opacity: 0.25 → 0.85` on a 700ms
  sinusoidal loop (RN `Animated` with `useNativeDriver: true`, no
  Reanimated dep).
- The View is only mounted when `rushChargeRef.current >=
  RUSH_CHARGE_FULL * 0.75` AND `!rushActiveRef.current`, so the
  animation cost is zero outside of the imminent-nap window and
  disappears entirely once Rush fires. Gold border + outer glow
  halo via `shadowColor` on iOS and `elevation: 6` on Android.

## SALIHUB polish — top-right descriptor, Bonus hero, Backyard tier
### Descriptor overlay moved to screen top-right
- The pie-slice descriptor card used to anchor to the top-right of
  the wheel container with `top: -4, right: -4`, which covered the
  top row of pie slices. Moved the whole card out of the
  `ScrollView` into a new `styles.descriptorOverlay` absolute View
  anchored to the SafeAreaView (top:8, right:8), so it rides the
  screen corner and never obscures the carousel on open.
- Pie-wheel container no longer renders the descriptor child.

### Baby hero landed for Game 7
- Added `/app/frontend/src/games/bonus/baby-hero.tsx` matching the
  other six SALIHUB heroes' flat-vector, 280×160 "doodle on paper"
  style: a determined toddler in a diaper with the SALIHUB accent
  stripe, battle-cry "O" mouth, oversized plush rattle raised
  overhead with a star motif, a scared green germ fleeing to the
  right, scattered toy blocks on the playmat, dust motes on the
  wall, and purple motion sparkles trailing the rattle.
- Wired into `/app/salihub/[slug]/index.tsx` so tapping into the
  Bonus start screen now shows the hero in line with Space / Air /
  Land / Innards / High Seas / Underwater (all six were already
  built; only Bonus was falling through to the plain glyph).

### Backyard zone as locked upgrade tier
- `BBG_LEVELS` extended to **12 entries** per the original spec:
  L10 Sandbox Siege, L11 Patio Jungle, L12 Lord Influenza. Each
  carries a new `locked: true` flag, a Backyard-warm palette, and
  a bumped throttle floor + clearBonus so the ladder is ready to
  flip on when the content ships.
- Canvas `advanceLevel()` now ends the run with
  *"You cleared every open room. Backyard is locked for now."*
  when the writer finishes L9 instead of crashing into a missing
  scene.
- HUD level counter renamed from the hard-coded `L{level}/9` to
  `L{level}/{unlockedCount}` (currently 9, auto-updates when
  rows unlock).
- `BBGZone` widened to include `"backyard"`.
- Debrief shows a new **"Upgrade tier · locked"** section after
  the per-level breakdown with the three Backyard rows dimmed +
  🔒 badge + "Mutant Fleas, Sneeze Clouds, and Lord Influenza
  unlock in a future release." footnote.

## Baby Basha Germ — Audio + pacifier + carousel pulse
### Procedural audio for Bonus
- New `/app/scripts/generate_bonus_sfx.py` — pure-stdlib synth that
  outputs three short WAVs into `/app/frontend/assets/sounds/bonus/`:
  - **rattle-squeak.wav** (110ms) — a bell-enveloped pitch arch
    (420→680→440 Hz) with a sine + subtle saw harmonic so each bash
    reads as a rubber-ducky "weep" rather than a flat beep.
  - **giggle.wav** (900ms) — four fast "hee" syllables around 850-930 Hz
    with a breathy 2× harmonic and a tight bell envelope per syllable.
  - **cleanse-chime.wav** (600ms) — xylophone-style E-A-D triplet
    with a wood-grain odd harmonic that decays fast.
- `/app/frontend/src/games/bonus/sounds.ts` — `useBBGSounds` hook
  mirroring `useBeeps`. `play("squeak" | "giggle" | "cleanse")`
  with paired haptics (light / light / medium).
- Wiring: every bash plays `squeak`, every 0.9s of Naptime Rush
  fires a `giggle` chain (so the fever phase is a baby-laugh loop),
  and milestones + Rush trigger play `cleanse`.

### Baby Basha Germ pacifier
- Added a pacifier to the hero in `baby-hero.tsx`: a soft-yellow
  teat at the lips, a pink plastic shield (with two vents) over
  the chin, and a thin handle ring hanging below. Matches the
  owner's new tagline ("…with diaper and pacifier") and completes
  the silhouette next to the plush rattle.

### SALIHUB carousel selected-slice pulse
- Imported `Animated.createAnimatedComponent(Path)` and added a
  shared `pulse` Animated.Value looping 0↔1 over 1200ms with
  `Easing.inOut(Easing.sin)` (useNativeDriver: false — SVG props).
- When a slice is `isSelected`, an `<AnimatedPath>` overlay renders
  on top of the base slice with `strokeWidth: 4↔8` and
  `strokeOpacity: 0.35↔0.95`, so the current selection breathes
  gently and stays visually tied to the top-right descriptor even
  when the writer scrolls the page or dismisses the descriptor.


### SALIHUB — Spin-to-Pick wheel (Nov 2026)
- Added a **How picks work** rules card above the wheel with 4
  tier-count chips (2 at V.1 Blueprint, +1 at Author, Studio,
  Carpet). Chips light up in brand-primary for every tier the
  writer currently owns and stay muted otherwise.
- Added a fixed downward triangle **marker** at 12 o'clock and
  **pegs** on every slice boundary. Pegs sit inside the rotating
  group so they visually tick past the marker.
- New **Spin to pick a game** button under the wheel. Pressing
  it:
  1. Picks a random SALIHUB game from the currently unpicked
     pool (deterministic — `Math.random()` chooses *before* the
     animation starts so visuals and outcome stay in lock-step).
  2. Rotates the wheel for 5.6s through 12 full turns + the
     offset needed to park the chosen slice under the marker,
     using `Easing.out(Easing.cubic)` for a gradual slowdown.
  3. Shows a modal **Spin Result** card ("THE WHEEL LANDED ON
     …") with two primary CTAs: **Lock this in** and **Spin
     again**, plus a ✕ dismiss affordance. No auto-commit —
     writers decide whether to accept the roulette.
  4. "Lock this in" calls `picksApi.lockIn(landedSlug)` then
     snaps the wheel home. "Spin again" simply re-spins without
     consuming the current landing.
- The result card's footer line adapts to remaining slots:
  "…you'll still have N picks to make…" or "This would be your
  final pick."
- Manual flow (tap slice → descriptor → lock) is unchanged and
  still available whenever the wheel is at rest. Descriptor and
  Spin Result overlays are mutually exclusive so the UI never
  double-stacks.
- Files touched: `/app/frontend/app/salihub/index.tsx` only.

### SALIHUB — Wheel SFX + Lucky Streak chip (Nov 2026)
- Generated two new offline WAVs via
  `/app/scripts/generate_salihub_sfx.py`:
  - **peg-click.wav** (~40ms) — wooden tick around 1900→1400 Hz
    with odd-harmonic colour and a low-passed noise bed so it
    reads as wood tapping wood, not a pure beep.
  - **landed-chime.wav** (~850ms) — C5-E5-G5-C6 ascending major
    arpeggio with a soft bell overtone and a shimmer on the
    arrival C6. Pluck-style attack, exp decay, 60ms master tail.
- `/app/frontend/src/games/salihub/sounds.ts` — new
  `useSalihubSounds()` hook. Pools **3 click players** for
  round-robin retriggering (so rapid ticks don't chop each
  other off) and a single landed player. Click triggers
  `hapticSelection()`; landed triggers `haptic("success")`.
- Wiring in `/app/frontend/app/salihub/index.tsx`:
  - `spinRot.addListener` now also computes `bucket =
    floor(value / perSlice)` and plays **click** each time the
    bucket advances, throttled to one click per 55ms (~18 Hz
    cap) so the start-of-spin blur doesn't drown the audio bus.
  - The spin's `Animated.timing(..).start({finished})` callback
    now plays **landed** alongside setting `spinPhase="landed"`.
- **Lucky Streak chip**:
  - New `rejectedCount` state on the SALIHUB screen. Increments
    inside `handleSpinAgain` when the writer bails on a result.
    Resets to 0 on `handleLockLanded` and `handleDismissResult`.
  - `SpinResultCard` now takes a `rejectedCount` prop and
    renders a white pill chip "⚡ Lucky streak · N pass(es)"
    in the top-right of the coloured header when the count > 0.
    Uses the game's accent for the chip text and icon so the
    chip inherits the slice colour without clashing.
  - Singular/plural copy: "1 pass" vs "2 passes".
- Verified via screenshot automation: first spin shows no chip;
  after 1 reject chip reads "1 pass"; after 2 rejects reads "2
  passes"; after lock-in a fresh spin starts clean (count=0).

### SALIHUB — Confetti + Spin History Ticker + Dev-banner fix (Nov 2026)
- New reusable `/app/frontend/src/components/confetti-burst.tsx`:
  - Pure Animated + View (no SVG, no native modules). Works
    identically on web and native, `useNativeDriver: true`.
  - Spawns N rectangular particles (default 48), each with its own
    randomized start fraction, end fraction, fall height, rotation
    turns, size, shape (square or rect), and stagger delay.
  - Uses a single Animated.Value (0→1) over `duration` ms driven
    by `Easing.out(Easing.quad)`. Each particle computes its own
    localProgress via a delayed interpolation range.
  - Non-interactive (`pointerEvents="none"`) so it can't swallow
    touches on the card below. Calls `onComplete` when done.
- SALIHUB `handleLockLanded`:
  - Captures the locked game's accent before resetting state.
  - Flips `showConfetti=true` and sets `confettiAccent` so the
    burst uses the slice's colour plus `#fff`, `#f8d35a`, and
    `#ff8fb0` for a 4-colour pop.
  - Burst's `onComplete` clears both flags so the overlay fully
    unmounts.
- Spin History Ticker:
  - New `rejectedHistory: string[]` state on the SALIHUB screen,
    pushed to in `handleSpinAgain` (dedup + cap at 8), reset
    alongside `rejectedCount` on lock-in or dismiss.
  - A "YOU PASSED ON" row renders under the spin button showing
    the last 3 rejects as faded letter+title chips. The most
    recent reject uses the game's accentSoft background at 0.95
    opacity; older ones sit at 0.55 so the eye lands on the
    freshest one first.
  - Mutually visible with the spinning phase (the result card
    hides it during the "landed" phase, intentionally — the card
    is the active decision surface then).
- Dev-only web banner fix (`/app/frontend/app/_layout.tsx`):
  - react-native-web's Animated.View leaks the native-only
    `collapsable={false}` prop to the DOM, which React flags via
    `console.error`. Expo's web dev client surfaces that as a red
    toast at the bottom of the preview.
  - Patched `console.error` on web to swallow only messages that
    include "non-boolean attribute" or "collapsable". Every other
    error still reaches the toast and the real console.
- Verified via screenshots: confetti fires on lock-in with the
  locked game's colour, ticker correctly accumulates 1-2-3 chips
  across rejects and resets on lock-in, red dev banner is gone.

### Language Profiles — 10-slot /languages screen (Nov 2026)
- New `/app/frontend/src/lib/language-profiles.ts` — tier-agnostic
  registry of 10 profiles that wraps the existing offline
  `spellcheck.ts` engine:
  - 8 live: English, Spanish, French, German, Portuguese,
    Russian, Hindi, Chinese — each with endonym, flag glyph,
    `slatedTier` (sourced from `SPELLCHECK_LANGUAGE_TIER`),
    script type, and (for Cyrillic / Devanagari / Han) a
    plain-English keyboard hint.
  - 2 blank: `__A` / `__B` named "Reserved A" and "Reserved B",
    locked glyph, italic placeholder copy.
- Added `useActiveLanguageProfile()` hook. Persists the active
  profile id under AsyncStorage key `mee.language.v1`. On
  hydrate it also calls `setLanguage(code)` on the spellcheck
  module so a cold reboot restores spellcheck behaviour too.
  Blank profiles can't be activated (guarded in `setActive`).
- New `/app/frontend/app/languages/index.tsx` — dedicated route:
  - Hero: "SETUP · LANGUAGES" eyebrow, 1-line title, offline
    reassurance line, "8 live / 2 reserved" stat chips.
  - Active banner: green card when a profile is set; dashed
    empty-state card otherwise.
  - 10 profile cards, each with flag, English name, endonym,
    "Live" / "Reserved" chip, tier badge ("Studio · v3.00"),
    and for specialized-script profiles an amber "Special
    keyboard" chip.
  - Tap to expand — reveals the keyboard hint, an "Open device
    settings" button (uses `Linking.openSettings()`; iOS/Android
    don't expose a stable deep-link to keyboard settings so this
    is the best we can do), and a prominent "Activate" button
    that flips to green "Active" once selected.
  - Reserved cards are collapsed-only, show a dashed border and
    italic "Reserved for a future language" explainer.
- Added a `SECURITY → Languages` row to `/app/(tabs)/settings.tsx`
  linking to `/languages` with a globe icon and the helpful
  summary "10 profiles · 8 live offline dictionaries · 2 reserved".
- Tier assignments are informational only here (per owner's
  guidance: "tier agnostic... but slated to be opened at the
  applicable payment tier"). The badges stay in sync with the
  `SPELLCHECK_LANGUAGE_TIER` map in `spellcheck.ts` by import.
- Verified via screenshots: all 10 cards render, activating
  Hindi shows the green active banner, the Devanagari keyboard
  hint appears, "Open device settings" button renders, and the
  Settings entry point navigates to /languages cleanly.

### Languages — keyboard detector chip (Nov 2026)
- Added `useKeyboardAvailability()` hook in `language-profiles.ts`:
  - Native: reads `expo-localization`'s `Localization.getLocales()`
    and collects every `languageCode`.
  - Web preview fallback: reads `navigator.language` +
    `navigator.languages` so the chip behaves reasonably in the
    browser dev preview too.
  - Returns a `Set<string>` of lowercased language codes and a
    `refresh()` callback. An `AppState` listener re-reads
    locales when the app returns to the foreground so the chip
    flips automatically after the writer adds a keyboard in
    system settings.
- `/languages` wiring:
  - Each specialized-script profile (ru, hi, zh) now receives a
    `keyboardReady` boolean = `detected.has(profile.spellcheckCode)`.
  - Amber "Special keyboard" chip stays only while
    `keyboardReady=false`. When true, it swaps for a green ✓
    "Keyboard ready" chip (new `readyChip` style).
  - Expanded hint block turns into a green reassurance panel
    ("Your device already has a <Language> keyboard installed —
    you're ready to type in <endonym>.") and the "Open device
    settings" button is hidden so the primary Activate button
    takes full width.
  - `openDeviceSettings` also triggers `kb.refresh()` ~1s after
    Linking.openSettings() to catch same-session keyboard adds
    where the AppState event doesn't always fire (web).
- Verified via screenshots: with default `en-US` locale, all 3
  specialized cards show amber chips. After injecting
  `navigator.languages = ['en-US','ru-RU','hi-IN']`, Russian and
  Hindi flip to green "Keyboard ready" and their "Open device
  settings" buttons disappear; Chinese stays amber.

### i18n Phase A — foundation + pilot (Nov 2026)
- Installed `i18n-js` v4 (lightweight RN-friendly runtime; no code-mod required to flip locales).
- New `/app/frontend/src/i18n/`:
  - `index.ts` — exposes `i18n`, `setAppLocale(code)`, `getAppLocale()`,
    `useT()` hook. All 8 catalogs are bundled at build time via
    static `import` so Metro resolves them into the app and zero
    network reads happen at runtime.
  - `locales/en.json` (source of truth) plus `es/fr/de/pt/ru/hi/zh.json`
    (generated).
  - Internal pub/sub so every `useT()` consumer re-renders in
    lock-step when `setAppLocale` is called.
- `src/lib/language-profiles.ts` now also calls `setAppLocale(code)`
  on both initial hydration and on `setActive(id)`, so flipping a
  language profile swaps the UI copy instantly across every
  screen that consumes `useT()`.
- Pilot migration (in this phase, per owner's request):
  - `/app/languages/index.tsx` — every hard-coded string replaced
    with `t()` keys including per-profile `keyboardHint` and
    `readyHint` interpolation.
  - `/app/(tabs)/settings.tsx` — the SECURITY → Languages row.
- `/app/scripts/translate_strings.py`:
  - One-shot Python translator. Reads `en.json`, streams it
    through `gpt-5.6-terra` via `emergentintegrations.llm.chat`
    using the `EMERGENT_LLM_KEY`, emits parsed JSON for the 7
    target locales.
  - Prompt rules: preserve nested JSON structure, preserve
    `{{...}}` interpolation tokens verbatim, DO NOT translate
    brand / tier proper nouns (MEE, SALIHUB, Blueprint, Author,
    Studio, Carpet), keep typographic characters (— … ·) intact.
  - Rerunnable after any `en.json` edit — just re-execute the
    script, 7 fresh catalogs ship.
- EULA screen is intentionally excluded from the i18n pipeline
  per owner's request ("Skip the EULA, as I will rewrite it").
- Verified via screenshots: activating Spanish / Hindi / Chinese
  flips every string on the Languages screen + the Settings row
  in real time with no reload. Devanagari and Han glyphs render
  via the OS fallback font chain.
### Phases B+ still outstanding
- Phase B: migrate the remaining 20+ screens + components to `t()`
  keys, grow `en.json`, re-run the translator.
- Phase C: translate the 19 document templates + 13 hand-authored
  cover templates + 89 procedurally-generated cover variants
  (placeholder text only — HTML layout preserved).
- Phase D: bundle Noto Sans Devanagari and Noto Sans CJK via
  `expo-font` so Hindi and Chinese look crisp on every device.
- Phase D+: plurals, date / number formatting per locale.

### i18n Phases B + C + D (Nov 2026)

**Phase D — Fonts bundled**
- `NotoSansDevanagari-Regular.ttf` (215 KB) and
  `NotoSansSC-Regular.ttf` (10.5 MB) added to
  `/app/frontend/assets/fonts/`.
- New `/app/frontend/src/lib/script-fonts.ts` — lazy loader
  exposing `ensureScriptFontForLocale(code)`. Devanagari loads
  on first `hi` activation, SC on first `zh` activation. Latin
  and Cyrillic never touch the loader.
- Wired into `useActiveLanguageProfile` for both hydrate and
  `setActive` so the font is ready before the next render.

**Phase B — Pilot migration**
- Migrated:
  - `/app/(tabs)/settings.tsx` — the entire Preferences screen
    (header, trial banner, upgrade card, PLAN, SECURITY,
    Languages row, ABOUT, NAVIGATE, legal footer). Every
    hard-coded string now a `t()` key.
  - `/app/languages/index.tsx` — already done in the pilot.
- `/app/frontend/src/lib/i18n-bootstrap.ts` — new, called from
  `app/_layout.tsx` on cold launch. Reads the saved profile id
  from AsyncStorage and immediately flips `setAppLocale` plus
  `ensureScriptFontForLocale` so deep-linking to any screen
  renders in the writer's chosen locale instead of English.
- Translator script rerun — `en.json` grew to 8.8 KB with a
  comprehensive Settings namespace plus `common`, `start`,
  `onboarding`, `versions`, `about` namespaces ready for the
  next migration wave. All 7 target catalogs regenerated.
- Verified end-to-end: activating Hindi or Chinese then cold-
  navigating to `/settings` renders the whole screen in the
  active language with brand names preserved.

**Phase C — Template translations cached**
- `/app/scripts/translate_templates.py` — one-shot bulk
  translator. Imports `templates_data.TEMPLATES` and
  `cover_templates_data.COVER_TEMPLATES`, for each of the 7
  target locales sends the full `{id: {name, description}}` map
  to Claude Sonnet, writes the parsed response to
  `/app/backend/translations/{templates,covers}/<code>.json`.
- **Produced 14 catalog files** — 7 locales × 2 catalogs:
  - `templates/<code>.json` — 109 document template entries
    each with translated `name` + `description`.
  - `covers/<code>.json` — 13 cover template entries ditto.
- Preserved brand nouns (MEE, SALIHUB, Blueprint, Author,
  Studio, Carpet, GCA) verbatim across every locale.
- **Not yet done** (Phase C-B): translating the HTML `content`
  bodies of each template. Layout preservation requires
  careful placeholder handling (`[Book Title]`, etc.) so this
  is explicitly deferred.
- **Not yet done** (Phase C-C): backend endpoint merging the
  per-locale JSON over English at request time
  (`GET /api/templates?locale=es`). Files are cached; wiring
  is the remaining 20-line endpoint change.

**Phase B remaining (outstanding — next session)**
- Screens still hard-coded: `/start`, `/onboarding`, `/versions`,
  `/about`, `/(tabs)/index.tsx` (Home), `/(tabs)/documents.tsx`,
  `/(tabs)/environment.tsx`, `/(tabs)/fonts.tsx`,
  `/(tabs)/cover-options.tsx`, `/security`, `/feature-card`,
  `/preview-gallery`, `/licenses`, `/cover-preview`,
  `/cover-fullpage`, `/cover-templates-preview`, the editor,
  the SALIHUB screens, and ~30 shared components.
- EULA permanently excluded per owner's request.
- Game screens are mostly visual — low string count.

### i18n Phase B Wave 2 + C-B + C-C (Nov 2026)

**Phase B Wave 2 — 4 more screens migrated**
- `/app/(tabs)/settings.tsx` — *(previously in Wave 1, confirmed stable)*
- `/app/about.tsx` — eyebrow, title, three body paragraphs,
  four bullets, footnote, and the "Back to Start" pill all now
  `t()`-driven.
- `/app/onboarding.tsx` — all three slides now compute their
  STEPS array from `t()` so flipping language mid-tour updates
  the slide in place. Eyebrow / title / body / CTA / 3 bullets
  per slide = 15 translation points.
- `/app/start.tsx` — hero (`title`, `tagline`, `credit`,
  `eulaLink`), the three pills (`About`, `Versions`, `Exit` /
  `Minimize`) and the arming-retry micro-copy.
- `/app/versions.tsx` — eyebrow (first-run vs returning), hero
  title (first-run vs returning), "Restore purchases" button,
  the "What does this do?" explainer (title + body + OK).
  Per-tier feature bullets + pricing tables intentionally kept
  English in this wave — that's dense structured data for a
  later pass.
- Grew `en.json` from 8.8 KB → 12.9 KB. Re-ran translator →
  all 7 catalogs regenerated (es, fr, de, pt, ru, hi, zh).
- Verified in French: About top-to-bottom, Onboarding slide 1,
  Versions hero, Start hero — all flip cleanly.

**Phase C-C — Backend endpoint locale merge**
- New `/app/backend/template_localization.py`:
  - `localize(record, locale_code)` — shallow-merges the
    locale's cached `name` + `description` + translated `html`
    over the English source. Returns the input unchanged for
    `en` or any unsupported code.
  - Memoized JSON reads per (kind, locale). HTML read per
    (kind × locale × template_id) with graceful fall-back
    between folders (`templates/` ↔ `covers/`).
  - `_normalize()` accepts `es`, `es-ES`, `zh-Hans`, etc.
- `server.py` wired on four endpoints:
  - `GET /api/templates?locale=xx`
  - `GET /api/templates/gallery?locale=xx`
  - `GET /api/templates/{id}?locale=xx`
  - `GET /api/templates-full?locale=xx`
- Verified: `/api/templates/cover_book?locale=es` returns
  `name: "Libro"` with the Spanish-translated HTML.
- *Open gotcha:* my first HTML translator prompt included
  `[Titre du Livre]` as a French example — the LLM copied
  that literal into some Spanish outputs. Prompt now fixed;
  Spanish `cover_book.html` will come back clean on next
  run of `translate_template_html.py --locale es`.

**Phase C-B — HTML body translator**
- New `/app/scripts/translate_template_html.py` — one shot
  per (template × locale) over Claude Sonnet. Resumable
  (idempotent on existing files). 108 templates + 13 covers
  × 7 locales = 847 potential files; budget ~5 sec per call
  so plan for a long-running background job.
- Spanish partial run captured ~96 templates during this
  session; the remaining ~25 + all 6 other locales will run
  in the next session or as a background pipeline.
- Files land at:
  `/app/backend/translations/html/{templates,covers}/<code>/<id>.html`
  The backend `_load_html()` reads from either folder.
- Output verified byte-identical HTML tags / styles / hex
  colours with only visible text and `[Placeholder]` tokens
  translated.

**Remaining**
- Phase B Wave 3 — Home, Documents, Environment, Fonts,
  Cover Options, Security, Preview Gallery, Feature Card,
  Licenses, Editor, SALIHUB (shared components too).
- Phase C-B completion — run
  `translate_template_html.py` (no `--locale` arg) in a
  background pipeline for the remaining 6 locales.
- Phase C-B retranslate Spanish cover_book.html after prompt
  fix.


### i18n Phase B Wave 3 (Nov 2026) — Editor + high-value screens

**Screens migrated this wave**
- `/app/frontend/app/versions.tsx` — tier bullets + template names
- `/app/frontend/app/(tabs)/index.tsx` — Home
- `/app/frontend/app/(tabs)/documents.tsx` — Documents
- `/app/frontend/app/salihub/index.tsx` — SALIHUB
- `/app/frontend/app/editor/[id].tsx` — Rich text Editor
  (title placeholder, save-status pills, find/replace bar,
  all 20+ alerts, more-menu toggles, planner summary,
  web preview notice, zoom pill, table button, cover studio
  guards, import-as-template chooser)

**Mechanics**
- New namespace `editor` in `/app/frontend/src/i18n/locales/en.json`
  with ~130 keys (saveStatus, find, moreMenu, guards, toasts,
  alerts, pills, toolbar).
- Editor keeps an untranslated English sentinel `"Untitled document"`
  for the `canExportOrPrint` guard so the "no-title" rule survives
  across languages — only the visible placeholder is translated.
- `translate_strings.py` hardened with 3-attempt retry per locale
  so network hiccups no longer halt the whole run.

**Parity**
- 442 keys per catalog, perfect key parity across en/es/fr/de/pt/ru/hi/zh.
- 72 interpolation tokens (`{{count}}`, `{{name}}`, …) preserved
  byte-exact across all 7 translated locales.
- Visual verification in English and Hindi confirms editor renders
  with translated strings (Hindi sample: "5 शब्द · 29 वर्ण",
  "सहेजा गया · अभी", "प्रीव्यू और हल्का संपादन…").

**Still parked (per user request)**
- Phase C-B: running `translate_template_html.py` for the remaining
  6 locales + retranslating Spanish `cover_book.html`.

---

## Phase B — Wave 4 · Elite Level Unlock (ELU) + All Seven Games (ASG)

**Monetization gating for SALIHUB L10-L12 + extra slot picks**

- **ELU single** (`$2.50`, per game): unlocks L10-L12 for one SALIHUB
  game. Non-consumable, one-time SKU per slug
  (`my_escribe_engine_elu_{slug}`). State lives in
  `src/lib/elu.ts` → AsyncStorage `salihub.elu.v1`.
- **ELU bundle** (`$12.25`, all 7 games): unlocks L10-L12 across every
  SALIHUB game at $1.75/game ($5.25 saved).
- **ASG single** (`$4.25`, per game): tier-agnostic extra pick slot,
  so a Blueprint writer can top up their slot pool without
  climbing the paid-tier ladder. State lives in
  `src/lib/slot-unlock.ts` → AsyncStorage `salihub.asg.v1`.
- **ASG top-up** (`$21.25` max): all 5 remaining slots for a
  Tier 1 (Blueprint, 2 slots) writer at $4.25/slot — displayed
  cost scales down with current slot count via `asgTopUpCostUsd`.
- **Debrief Modal** (`src/components/elite-debrief-modal.tsx`):
  single purchase surface rendered from the SALIHUB hub card. Shows
  "Unlocked" chips in real time, gates ASG section when
  `slotCount >= 7`, routes through `src/lib/iap.ts` wrapper (real
  RevenueCat on native builds, simulated Alert confirmation on
  web preview / Expo Go).
- **Profiles #9 and #10**: kept clean/spare as the user instructed
  — ELU/ASG state lives in the main system (iap wrapper +
  per-feature AsyncStorage keys) and is user-global rather than
  profile-scoped.



### Wave 4 polish — Receipt + confetti + pulsing badge

- **ConfettiBurst + Receipt pill** inside `elite-debrief-modal.tsx`:
  - After any successful purchase (ELU single / ELU bundle / ASG
    single / ASG bundle) a success chip slides in at the top of the
    modal ("Elite unlocked · Air", "All remaining slots unlocked", …)
    and a confetti burst fires in matching accent colours.
  - Receipt auto-clears in 2.6s; confetti self-clears via its own
    `onComplete`. Both share a single `celebrate(label, accent)`
    helper so new CTAs only need one line to hook into the party.
  - Also triggers a success-flavoured `Haptics.notificationAsync`
    on native.
- **PulsingDot** (`src/components/pulsing-dot.tsx`): reusable
  looping Animated dot. On SALIHUB the Debrief card now shows it
  in the top-right corner when the writer owns ELU unlocks for
  games they haven't yet slotted — the card subtitle flips from
  the generic "Unlock L10-L12…" to "N Elite unlocks waiting — pick
  to play" so the stranded purchase is obvious.
- **Hook rehydration fix** in `useElu` + `useSlotUnlock`: the
  `unlocks` / `extraSlugs` arrays were memoised with `[]` deps and
  stayed empty even after the async disk load resolved. Swapped to
  a per-render snapshot so the Debrief card and the modal re-render
  the moment the cache fills in.
- **Web preview Alert fix** in `iap.ts`: `Alert.alert`'s button
  callbacks are stubbed on react-native-web, so the simulated
  purchase hung forever. On web we now route through
  `window.confirm`; native keeps the proper Alert dialog.

### Phase C-B kicked off (background)

- `translate_template_html.py` relaunched for all 6 remaining
  locales in parallel — fr, de, pt, ru, hi, zh. 108 templates + 13
  covers per locale (~726 LLM calls total via Claude Sonnet).
  Resumable: files with non-zero size on disk are skipped, so
  killing + restarting any process is safe.
- Live log directory: `/app/backend/translations/html/logs/`.



## Session N+1 — Restore + Bundle confetti + Phase C-B complete

### Restore Purchases (P0 ✅)

- New `restoreUnlocks()` in `src/lib/iap.ts` with the same
  native-vs-mock dispatch as the rest of the IAP wrapper. On a real
  device it asks RevenueCat to replay receipts, inspects
  `allPurchasedProductIdentifiers`, and grants matching ELU / ASG
  slugs via `grantEluSlugs` / `grantAsgSlugs` (handles bundle SKUs
  too). On web / Expo Go it rereads the AsyncStorage caches so any
  hook that mounted before load finished re-renders.
- "Restore purchases" row with a `refresh-ccw` glyph now lives in
  the Debrief footer above the fine-print line. Tapping it always
  fires the receipt pill — "Restored · 7 Elite + 3 Slot unlocks" on
  success, "Nothing to restore yet" on an empty wallet — plus a
  Success / Warning haptic on native.

### Bundle Confetti Variant (P0 ✅)

- `ConfettiBurst` now takes an optional `variant: "single" | "bundle"`.
- Bundle preset: 110 particles (vs. 48), 2.8s duration (vs. 1.8s),
  0.72 horizontal spawn arc (vs. 0.3), 0.55 stagger window (vs.
  0.15) — so full-bundle unlocks land as a long, wide cascade
  instead of a tight pop.
- Modal now passes `variant: "bundle"` on both ELU Bundle and ASG
  Bundle successes; per-game unlocks keep the single-burst preset.

### Phase C-B (P2 ✅)

- All 7 locales complete: 108 templates × 7 + 13 covers × 7 =
  847 pre-translated HTML files on disk under
  `/app/backend/translations/html/`. Translator script no longer
  running (nothing left to translate).
