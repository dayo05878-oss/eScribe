// Selection-scoped formatting helpers. These build small JS snippets that
// are injected into either the native RichEditor's WebView (via
// RichEditor.injectJavascript) or the web-only WebEditor (via
// WebEditorHandle.runScript). Both surfaces target the browser DOM
// selection API, so the exact same snippet works cross-platform.
//
// Design notes:
//   * document.execCommand("fontSize", …) only accepts the legacy 1-7
//     scale, so we can't ask for "20px" directly. Instead we set
//     fontSize=7 (which produces `font-size: xx-large`), then walk the
//     freshly-inserted spans and rewrite them to the pixel size we
//     actually want. This preserves nested formatting (bold, italic,
//     colour) inside the selection while wrapping it with a size rule.
//   * document.execCommand("fontName", …) with styleWithCSS=true
//     produces inline `font-family` spans — good enough for a per-
//     selection font change and reversible via the same command.

/**
 * Applies a font family to the current selection. Also injects the
 * Google Fonts stylesheet for the requested family (once per family)
 * so the font actually renders on both the native WebView and the web
 * contenteditable surface.
 */
export function fontFamilyScript(family: string, googleFontsUrl?: string): string {
  const safe = family.replace(/"/g, '\\"');
  const cssHref = googleFontsUrl ? JSON.stringify(googleFontsUrl) : "null";
  return `
    try {
      // 1) Lazy-load the Google Fonts CSS for this family so the WebView
      //    actually has the glyphs.  Idempotent via a data-attribute
      //    key derived from the family name.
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
      // 2) Wrap the selection in a span with the chosen font family.
      document.execCommand("styleWithCSS", false, "true");
      document.execCommand("fontName", false, "${safe}");
    } catch (e) {}
  `;
}

/**
 * Applies an absolute pixel font size to the current selection.
 * See design note above for why we execCommand("fontSize",7) then rewrite.
 */
export function fontSizeScript(px: number): string {
  const size = Math.max(6, Math.min(200, Math.round(px)));
  return `
    try {
      document.execCommand("styleWithCSS", false, "true");
      // Mark spans BEFORE running the command so we can distinguish
      // newly-inserted ones from anything already present.
      var _sel = window.getSelection();
      if (!_sel || _sel.rangeCount === 0) return;
      document.execCommand("fontSize", false, "7");
      // Any span with font-size: xx-large (7) inside the editor is one
      // we just produced — rewrite it to the pixel size we actually want.
      var root = document.body;
      var spans = root.querySelectorAll('span[style*="xx-large"], font[size="7"]');
      spans.forEach(function(s) {
        if (s.tagName === "FONT") {
          // Legacy <font size="7"> — replace with a span so we can
          // set an inline font-size in pixels.
          var span = document.createElement("span");
          span.style.fontSize = "${size}px";
          while (s.firstChild) span.appendChild(s.firstChild);
          s.parentNode && s.parentNode.replaceChild(span, s);
        } else {
          // Strip the "xx-large" declaration and set our pixel value.
          s.style.fontSize = "${size}px";
        }
      });
    } catch (e) {}
  `;
}

/**
 * Removes any inline font-size on the current selection (best-effort).
 * Handy for a "Clear size" button on the left rail.
 */
export function clearSizeScript(): string {
  return `
    try {
      var _sel = window.getSelection();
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
    } catch (e) {}
  `;
}

/** Font size options shown in the left-rail dropdown. */
export const FONT_SIZE_STEPS: number[] = [
  10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 42, 48, 56, 64, 72, 96,
];
