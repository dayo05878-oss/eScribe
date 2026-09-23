# FreeType Document Editor — PRD

## Vision
A distraction-free mobile word processor that only ships with open-source,
free-to-redistribute fonts, so users can write and share documents without
worrying about typeface intellectual-property restrictions. Documents export
to universal formats (PDF, HTML, RTF, TXT) that open natively in Word,
Pages, Google Docs, LibreOffice and WordPerfect with no intermediary app.

## Core features (MVP + iteration 2)
1. **Documents Library** — list all documents (title, updated date, word
   count, font), long-press or trash icon to delete (soft-delete), floating
   `+` FAB to create a new document and jump straight into the editor.
2. **Rich Text Editor** — WebView-based rich editor with:
   - Sticky top mini-bar: back, editable title, **reading-theme toggle**, more menu
   - Sub-bar (hidden in Focus theme): font pill (opens font picker), live word/char count, autosave status
   - Formatting toolbar: undo, redo, bold, italic, underline, strike,
     H1/H2/H3, bulleted list, numbered list, blockquote, align L/C/R/J,
     remove formatting
   - Autosaves every 800 ms after changes settle
   - Editor renders in the selected free font (loaded via Google Fonts CSS)
   - **Reading Themes**: Paper (default warm off-white), Sepia (amber, easy on eyes),
     Focus (minimal chrome + larger text). Choice persists via storage.
3. **Font Library** — 29 curated free/open-source fonts across serif,
   sans-serif, monospace, display and handwriting categories. Every row
   previews the font name rendered *in that font* (loaded on the fly with
   `expo-font`), shows a license badge (OFL, Apache, Ubuntu, MIT, Public)
   and a category tag. Sticky top chip row filters by license.
   **Live search** input above the chips filters by name / category /
   description / license (intersects with the license chip).
4. **Settings** — default font (managed from the Fonts tab), default font
   size, PDF page size, and an info box explaining the app's freedom.
5. **Offline export** — one tap → `.pdf`, `.html`, `.rtf` or `.txt`,
   shared via the OS share sheet. All conversions run on-device.
6. **Markdown / Plain-text Import** — paste in the editor's more menu OR
   pick a local `.md`/`.txt` file. Markdown (headings, bold/italic,
   ordered/unordered lists, blockquote, code, links) converts to rich
   HTML and is inserted into the current document.
7. **Shareable Snippets** — a composer bottom sheet in the editor takes a
   passage + optional attribution and renders a beautiful typeset image
   card in the currently-selected font. Four card styles (Paper / Ink /
   Sepia / Sunset). One tap captures the card as PNG (via
   `react-native-view-shot`) and shares it via the OS share sheet.

## Non-goals for MVP
- Collaboration / real-time multi-user editing
- Cloud sync between devices (single-device MongoDB only)
- OCR, dictation, spell-check
- Import from `.docx` (opening `.html`/`.rtf` in Word round-trips fine)

## API contract (backend)
`GET  /api/documents` → `DocumentListItem[]`
`POST /api/documents` → `Document`
`GET  /api/documents/{id}` → `Document`
`PUT  /api/documents/{id}` → `Document`
`DELETE /api/documents/{id}` → `{success: true}` (soft delete)
`GET  /api/fonts?license=OFL|APACHE|UBUNTU|MIT|PUBLIC` → `Font[]`
`GET  /api/fonts/licenses` → `LicenseDetail[]`
`GET  /api/fonts/search?q=` → `Font[]`

## Non-proprietary word-processor features covered
Bold / italic / underline / strikethrough, three heading levels, ordered
and unordered lists, blockquote, four alignment modes, undo/redo,
font family selection (open-source only), font size, autosave, offline
export to universal formats, plain-text word/char counts.
