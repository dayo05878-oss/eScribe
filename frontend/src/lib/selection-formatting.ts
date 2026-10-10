// Selection-scoped formatting helpers. These build small JS snippets
// that run in a browser DOM context — either the native RichEditor's
// WebView (via RichEditor.injectJavascript) or the web-only WebEditor
// (via WebEditorHandle.runScript). Both surfaces target the browser
// selection API, so the exact same snippet works cross-platform.
//
// IMPORTANT: every snippet is wrapped in an IIFE so top-level `return`
// statements are legal everywhere. On native RichEditor the raw script
// is injected at the top level of a WebView — without the IIFE a
// `return` outside a function becomes a SyntaxError and the whole
// snippet silently no-ops. That bit us on Blueprint/Author Expo Go
// (size dropdown appeared unresponsive).
//
// Design notes:
//   * document.execCommand("fontSize", …) only accepts the legacy 1-7
//     scale, so we can't ask for "20px" directly. Instead we set
//     fontSize=7 (which produces `font-size: xx-large` or a legacy
//     <font size="7">), then walk the freshly-inserted nodes and
//     rewrite them to the pixel size we actually want.
//   * document.execCommand("fontName", …) with styleWithCSS=true
//     produces inline `font-family` spans — reversible via the same
//     command.

/** Wraps `body` as `(function(){ try { body } catch(e){} })();`. */
function wrapIIFE(body: string): string {
  return `(function(){try{${body}}catch(e){}})();`;
}

/**
 * Applies a font family to the current selection. Also injects the
 * Google Fonts stylesheet for the requested family (once per family)
 * so the font actually renders on both the native WebView and the web
 * contenteditable surface.
 */
export function fontFamilyScript(family: string, googleFontsUrl?: string): string {
  const safe = family.replace(/"/g, '\\"');
  const cssHref = googleFontsUrl ? JSON.stringify(googleFontsUrl) : "null";
  return wrapIIFE(`
    var _sel = window.getSelection && window.getSelection();
    if (!_sel || _sel.rangeCount === 0) return;
    // Lazy-load the Google Fonts CSS for this family. Idempotent via a
    // data-attribute key derived from the family name.
    var href = ${cssHref};
    if (href) {
      var key = "gf-" + ${JSON.stringify(safe)}.replace(/[^a-z0-9]/gi, "-").toLowerCase();
      if (!document.querySelector('link[data-gfkey="' + key + '"]')) {
        var l = document.createElement("link");
        l.rel = "stylesheet";
        l.href = href;
        l.setAttribute("data-gfkey", key);
        document.head.appendChild(l);
      }
    }
    document.execCommand("styleWithCSS", false, "true");
    document.execCommand("fontName", false, "${safe}");
  `);
}

/**
 * Applies an absolute pixel font size to the current selection.
 * See design note above for why we execCommand("fontSize",7) then
 * rewrite the resulting nodes.
 */
export function fontSizeScript(px: number): string {
  const size = Math.max(6, Math.min(200, Math.round(px)));
  return wrapIIFE(`
    var _sel = window.getSelection && window.getSelection();
    if (!_sel || _sel.rangeCount === 0) return;
    if (_sel.toString().length === 0) return;
    document.execCommand("styleWithCSS", false, "true");
    document.execCommand("fontSize", false, "7");
    // Rewrite any just-inserted size-7 markers (span with font-size:
    // xx-large OR legacy <font size="7">) to our pixel value.
    var spans = document.body.querySelectorAll(
      'span[style*="xx-large"], font[size="7"]'
    );
    spans.forEach(function(s) {
      if (s.tagName === "FONT") {
        var span = document.createElement("span");
        span.style.fontSize = "${size}px";
        while (s.firstChild) span.appendChild(s.firstChild);
        s.parentNode && s.parentNode.replaceChild(span, s);
      } else {
        s.style.fontSize = "${size}px";
      }
    });
  `);
}

/**
 * Removes any inline font-size on the current selection (best-effort).
 * Handy for a "Clear size" button on the left rail.
 */
export function clearSizeScript(): string {
  return wrapIIFE(`
    var _sel = window.getSelection && window.getSelection();
    if (!_sel || _sel.rangeCount === 0) return;
    var range = _sel.getRangeAt(0);
    var walker = document.createTreeWalker(
      range.commonAncestorContainer,
      NodeFilter.SHOW_ELEMENT,
      null,
      false
    );
    var el;
    while ((el = walker.nextNode())) {
      if (range.intersectsNode(el) && el.style && el.style.fontSize) {
        el.style.fontSize = "";
      }
    }
  `);
}

/**
 * Inserts raw HTML at the current caret / selection position.
 * `where` controls page-break framing:
 *   * "above" → page break BEFORE the insertion (new page then content)
 *   * "below" → page break AFTER  the insertion (content then new page)
 *   * "same"  → no page break, drop content inline at the caret
 * Used by the "Import Cover" commands on the left rail.
 */
export function insertHtmlScript(
  html: string,
  where: "above" | "below" | "same",
): string {
  const payload =
    where === "above"
      ? `<div style="page-break-before:always;break-before:page;"></div>${html}`
      : where === "below"
        ? `${html}<div style="page-break-after:always;break-after:page;"></div>`
        : html;
  // JSON.stringify safely escapes quotes, backslashes, and newlines
  // for both execCommand("insertHTML") and the setContent fallback.
  const safe = JSON.stringify(payload);
  return wrapIIFE(`
    try {
      document.execCommand("insertHTML", false, ${safe});
    } catch (e) {
      // Fallback: append to body if insertHTML is unavailable.
      var wrap = document.createElement("div");
      wrap.innerHTML = ${safe};
      document.body.appendChild(wrap);
    }
  `);
}

/** Font size options shown in the left-rail dropdown. */
export const FONT_SIZE_STEPS: number[] = [
  10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 42, 48, 56, 64, 72, 96,
];
