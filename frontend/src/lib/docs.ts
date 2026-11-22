// User Manual / Documentation for My eScribe Engine™
// -----------------------------------------------------
// English-only for now — translations will follow in a later pass
// alongside the EULA translation workflow. The screen at
// /app/frontend/app/docs.tsx renders DOCS_TEXT verbatim and lets
// writers download it as a .txt file for offline reference.

export const DOCS_VERSION = "1.0.0";
export const DOCS_LAST_UPDATED = "November 22, 2026";

export const DOCS_TEXT = `My eScribe Engine™ (MEE™) — User Manual
Version ${"${DOCS_VERSION}"}, Last updated ${"${DOCS_LAST_UPDATED}"}
© 2026 GCA

Welcome.

This manual is a tour of what you can do inside My eScribe Engine™, how the four versions differ, and where to find every tool when you need it. It is written for first-time writers and for daily users returning to settle a specific question. Keep it on your device — a tap on the Download pill at the bottom saves the whole guide as a plain-text file you can read offline, print, or share.

----------------------------------------------------------------
1. First launch
----------------------------------------------------------------

The very first time you open My eScribe Engine™, three screens guide you in:

(a) Start. The branded landing screen you now see on every launch. Tap Start to enter the app, About to read the brand story, Versions to pick or change your tier, or Exit to close. The centre chip with the speaking-head glyph opens the Language Profile picker — you can change the in-app language before touching any other button.

(b) EULA. A long legal document you must read and scroll to the end of. The EULA governs the use of the Software, and acceptance is permanent — only required once per version. Tap Download / share to save a copy for your records.

(c) Versions. You pick one of four tiers to buy — Blueprint, Author, Studio, or Carpet — and the app unlocks the matching templates, fonts, monograms, and SALIHUB slots. Each tier is a single purchase; there are no monthly fees.

Returning writers skip steps (b) and (c) and go straight from Start into the Home tab.

----------------------------------------------------------------
2. The four versions
----------------------------------------------------------------

Every writer starts somewhere on this ladder. Higher versions include everything from the versions below them.

Version 1.00 — Blueprint
  • English only.
  • Seven core templates spanning Agility & Plans, Business & Office,
    Career & Human Resources, and Data & Forms.
  • Two SALIHUB slots to play in your downtime.
  • Open-source fonts, basic monogrammed papers, and starter covers.

Version 2.00 — Author
  • Adds French, Portuguese, and Spanish UI + spellcheck.
  • Four more templates.
  • One more SALIHUB slot (three total).
  • Expanded cover and monogram libraries.

Version 3.00 — Studio
  • Adds Russian and Hindi.
  • Two more templates (including Project Risk Register and more).
  • One more SALIHUB slot (four total).
  • Advanced eScribe Tools: running headers, footnotes, density pills.

Version 4.00 — Carpet
  • Adds German and Mandarin — eight languages total.
  • Full template roster (17+ templates).
  • Five SALIHUB slots — the full seven-game library accessible.
  • Every cover, monogram, and font unlocked.

You can upgrade at any time from Settings → Plan or the Versions screen.

----------------------------------------------------------------
3. The Home tab
----------------------------------------------------------------

The Home tab is your launching pad. It has:

(a) Hero card. A large tile showing the Preview Gallery entry, tier-tinted to match your active version.

(b) Versions pill. A small chip showing which version you are on. Tap it to browse the Preview Gallery filtered to your tier.

(c) Templates list. Every template available at your tier, launchable with a tap. Tap once to open a fresh document based on that template.

(d) Monogram papers (bottom). A horizontal strip of monogrammed paper backgrounds for new documents.

Below the tabs: Documents · Fonts · Covers · Environment · Security · Settings.

----------------------------------------------------------------
4. The Editor
----------------------------------------------------------------

Open any template or saved document and you land in the Editor. The Editor is the heart of the app.

4.1 The top bar carries the back arrow, the editable document title, a reading-theme toggle, and a file-operations overflow menu (import, export, save-as, print).

4.2 The sub-bar carries utility pills: current font, eScribe Tools, Chapter shortcut, active running-header override chip, page rotation, page numbers, word count, and the live "Saved · just now" indicator.

4.3 The paper surface is the WYSIWYG writing area. Pinch to zoom the paper (half to triple scale). A chunky orange scrollbar on the right shows your position and marks every H1/H2/H3 heading with a dark notch so you can jump between chapters at a glance.

4.4 eScribe Tools. Tap the eScribe pill (or the ☰ rail shortcut) to open the eScribe Tools modal. Four tabs: Section (chapter breaks with roman or arabic numbering), Header (running headers that repeat at the top of each page), Footnote (numbered footnotes with hover preview), and Density (compact / comfortable / roomy spacing for the active block). All four tools insert tappable pills in the document body; long-press a pill to delete, tap to re-edit.

4.5 Chapter Autofill. When you insert a Section pill with an empty title and the next heading in the document has text, the pill autofills with that heading. This keeps your Table of Contents in sync without re-typing.

4.6 Doc Outline Panel. Tap the outline icon on the sub-bar rail to slide in the outline panel. It shows every section and every H1/H2/H3 in your document. Features:
  • Tap a row to jump to that heading.
  • Long-press and drag a section row to reorder chapters.
  • Double-tap a section row to rename it inline.
  • Tap the chevron on a section to collapse/expand its children.
  • Use "Collapse All" / "Expand All" in the sticky header.

4.7 Reading themes. Three themes: cream (default), sepia, and dark. Change from the theme toggle on the top bar.

4.8 Autosave. The Editor saves every ~2 seconds after you stop typing. The "Saved · Xs ago" indicator on the sub-bar shows the latest save time. Transient pagination markers (page breaks, running headers, legend chips) are stripped before saving so the stored HTML is clean and exportable.

4.9 Zoom. Pinch to scale the paper between 0.5× and 3×. The zoom pill in the corner shows the current scale; tap it to reset to 1×.

----------------------------------------------------------------
5. Covers, Fonts, and Monograms
----------------------------------------------------------------

5.1 Covers. 34 cover designs across 7 categories (reports, books, journals, newsletters, pitch-decks, proposals, theses). Preview them in full page via the Preview Gallery or Covers tab. Apply any cover to the active document from the Editor's file menu.

5.2 Fonts. Over a dozen open-source fonts preloaded per tier. Browse them in the Fonts tab or the eScribe font pill on the Editor sub-bar. Fonts display with real pixel-perfect PNG previews served by the app backend. Pinch-to-zoom works on the preview strip.

5.3 Monograms. Letter-stamped paper backgrounds (A–Z) arranged by typographic style (serif, script, geometric). Attach a monogram to a document from the Home tab's monogram strip.

----------------------------------------------------------------
6. SALIHUB — the games carousel
----------------------------------------------------------------

Writing is consuming. SALIHUB is a built-in 7-game carousel for your downtime. The letters stand for Space, Air, Land, Innards, High Seas, Underwater, and Baby-Bash-a-Germ. Open it from the SALIHUB tile in the app.

(a) You get a limited number of pick slots based on your tier: 2 at Blueprint, +1 at each paid tier (up to 5 at Carpet).

(b) Tap a slice of the pick wheel to read its summary, or spin the wheel for a random pick. Picks are permanent — you cannot swap a game out once a slot is filled.

(c) Each game has its own instruction screen (tap the slice to preview, then tap Play). High scores are stored per game.

(d) Every game has a Forgiveness toggle — High (3 lives, short grace window) or Low (1 life, instant reset). Change globally from SALIHUB's Forgiveness card, or per-game from the start screen of that game.

----------------------------------------------------------------
7. Language profiles
----------------------------------------------------------------

Eight language profiles ship live: English, French, Spanish, Portuguese, German, Russian, Hindi, and Simplified Chinese. The picker is the speaking-head chip on the Start screen.

7.1 Each profile row is written in its own language so a writer who accidentally activated the wrong one still recognises their mother tongue in the list.

7.2 Switching a profile instantly re-renders every app screen in the new language — Home, About, Versions, EULA, Editor labels, SALIHUB, settings. The underlying document content (your HTML) is never translated.

7.3 Tier matters for which profiles are purchasable. Blueprint ships English only; higher tiers unlock additional languages. Writers on a lower tier can still PREVIEW any installed language profile to understand the app before purchasing.

----------------------------------------------------------------
8. Settings
----------------------------------------------------------------

Reach from the Settings tab. Key cards:

8.1 Plan. Shows your current tier and lets you upgrade to a higher one. Also carries the Restore Purchases pill (re-syncs your paid tier from your platform account), the Preview Tier toggle, and a dev-only Reset button (visible only in development builds).

8.2 Security. Enable a PIN or biometric lock on the Start screen. Controls auto-lock timeout.

8.3 About. Opens the About page with the brand story, template roster, and language ladder.

8.4 Preview Gallery. Direct entry to the full catalog of covers and monograms across all tiers.

----------------------------------------------------------------
9. Documents and storage
----------------------------------------------------------------

My eScribe Engine™ is local-first. Every document you create is stored on your device. There is no monthly cloud subscription and no account to sign up for.

9.1 The Documents tab lists every saved document with its last-saved timestamp and a preview thumbnail.

9.2 Documents are stored in the device's secure app storage. They are not synced across devices by default — a future release will introduce opt-in device-to-device transfer.

9.3 Export options (from the Editor's file menu): PDF, DOCX, HTML, plain text, and Markdown.

9.4 Save-as creates a new document seeded from the active one, preserving the original.

9.5 Delete is a two-tap confirm to prevent accidents. Deleted documents are recoverable from the Documents tab's "Recently deleted" row within 14 days.

----------------------------------------------------------------
10. Keyboard shortcuts (physical keyboards)
----------------------------------------------------------------

When a physical keyboard is attached (iPad with Magic Keyboard, Android tablet with Bluetooth keyboard):

  ⌘ B / Ctrl B      Bold
  ⌘ I / Ctrl I      Italic
  ⌘ U / Ctrl U      Underline
  ⌘ K / Ctrl K      Insert link
  ⌘ S / Ctrl S      Force save
  ⌘ F / Ctrl F      Find and replace
  ⌘ Z / Ctrl Z      Undo
  ⌘ ⇧ Z / Ctrl Y    Redo
  ⌘ ↵ / Ctrl ↵      Insert section break
  Tab               Indent block / move to next cell in table
  Shift + Tab       Outdent block / move to previous cell

Soft keyboard: swipe to the right of the toolbar on the Editor for a quick bold/italic/underline row.

----------------------------------------------------------------
11. Export, print, and share
----------------------------------------------------------------

Every writer needs to get their work out of the app at some point.

11.1 Print. Tap the Print option in the Editor's file menu. The document is paginated using the active page size, orientation, and density. Generates a system print sheet (AirPrint on iOS, Android Print Framework).

11.2 PDF. Export → PDF produces a flat, print-ready PDF with embedded fonts, cover page, and page numbers if enabled.

11.3 DOCX. Produces a Microsoft Word–compatible file. Tables, footnotes, and headings survive the export.

11.4 Plain text / Markdown. Strips styling but preserves document structure.

11.5 Share. On iOS the system share sheet appears; on Android an intent chooser. You can share to any installed app that accepts the exported MIME type.

----------------------------------------------------------------
12. Troubleshooting
----------------------------------------------------------------

Common issues and fixes:

12.1 "A font isn't showing." Some Devanagari and CJK fonts download on first use when you switch to the Hindi or Mandarin profile. Wait a few seconds after switching profiles and the font ladder refreshes.

12.2 "My document didn't save." Check the sub-bar indicator — if it shows "Saving…" give it a moment. If it says "Error", pull-down to refresh the Documents tab and the autosave queue retries. Your device storage has to be writable.

12.3 "I can't upgrade." Make sure you are signed into the App Store / Google Play account that owns (or will own) the purchase. Then tap Restore Purchases in Settings → Plan. If the issue persists, check gcazone.com/support.

12.4 "The EULA prompt reappears." A new EULA version has shipped. Read and re-accept — the stored acceptance tracks the version string.

12.5 "The language picker doesn't change my spellcheck." The spellcheck engine downloads its dictionary on first switch. Give it ~10 seconds then start typing again.

----------------------------------------------------------------
13. Where to go next
----------------------------------------------------------------

  • About page — the brand story.
  • Versions screen — see every tier side-by-side.
  • Preview Gallery — browse covers and monograms.
  • SALIHUB — take a break between paragraphs.
  • gcazone.com/solutions — visit GCA's product suite.

Serious tools for serious writing.

— The GCA team`
  .replace(/\$\{DOCS_VERSION\}/g, DOCS_VERSION)
  .replace(/\$\{DOCS_LAST_UPDATED\}/g, DOCS_LAST_UPDATED);
