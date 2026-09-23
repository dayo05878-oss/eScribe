# My Easy Editor — PRD

## Vision
A distraction-free mobile word processor with only open-source, freely
redistributable fonts. Answers the "are these fonts IP-safe?" question
inside the product and delivers a full non-proprietary writing tool
that exports to any mainstream word processor without an intermediary.

## Editions (one-time payments, mobile only)

| Edition | Product ID | Price | Positioning |
|---|---|---|---|
| **My Easy Editor** (v1.00) | — | Free | Baseline: answer the IP question + minimum writing tool |
| **Studio** (v2.00) | `my_easy_editor_studio` | $19.99 | Solo daily writer power features |
| **Plus** (v3.00) | `my_easy_editor_plus` | $49.99 | Multi-device, multilingual, templates |
| **Premium** (v4.00) | `my_easy_editor_premium` | $69.99 | Custom fonts, AI assist, translation, handwriting |

Every paid tier includes everything below it (hierarchical entitlements
via RevenueCat: `studio_access` ⊂ `plus_access` ⊂ `premium_access`).

Every non-Premium user can start **one 10-day free trial** of the next
tier above their current one (client-side gate; not a RevenueCat trial).

## Feature matrix (see `src/lib/entitlements.ts`)

### Free (always on)
- 29 curated open-source fonts + license badges
- Rich editor (B/I/U/S, H1-3, lists, quote, align L/C/R/J, undo/redo)
- Paper reading theme
- Local documents (offline)
- Export: PDF, HTML, TXT
- Snippet share (4 built-in styles, no saved presets)
- Markdown / .txt import
- Local autosave
- **Licenses & Credits** screen with copy-to-clipboard attribution
- Web preview / light-edit fallback (contentEditable) for docs opened in a browser

### Studio unlocks
- Sepia reading theme
- Distraction Timer + streaks
- Snippet Presets (unlimited saves)
- Tables in the editor
- RTF import & export
- 100+ fonts (expanded catalog — planned)
- Custom font size & line spacing (planned)

### Plus unlocks
- Focus reading theme
- Cloud Sync (Google Sign-in, docs follow user across devices)
- 30-day version history (planned)
- Multilingual UI (planned)
- .docx import (planned)
- Templates library (planned)
- 300 dpi print-ready PDF (planned)

### Premium unlocks
- Custom-font upload (BYO licensed fonts) (planned)
- 90-day version history (planned)
- .docx / .odt export (planned)
- AI writing assist (planned)
- Full-document translation (planned)
- Advanced snippet exports — story format, animated GIF (planned)
- Handwriting-to-text via stylus (planned)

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
- Entitlement map: studio_access / plus_access / premium_access.
- Product IDs: my_easy_editor_studio / _plus / _premium.
- Trials remain server-side via `/api/trials/*`.
- `_layout.tsx` calls `initIAP()` once on mount.
- `expo-dev-client` added; keys must be set before running EAS build.

### Production checklist for user
1. Create products in App Store Connect + Google Play Console with the
   three product IDs above (non-consumable, matching prices).
2. Configure RevenueCat: import products, create entitlements
   `studio_access` / `plus_access` / `premium_access`, and a `default`
   offering containing all three packages.
3. Paste the platform-specific public SDK keys into `frontend/.env`
   as `EXPO_PUBLIC_RC_IOS_KEY` and `EXPO_PUBLIC_RC_ANDROID_KEY`.
4. Publish + generate iOS and Android builds from the Emergent
   dashboard. Purchases will not work in Expo Go / web preview.
