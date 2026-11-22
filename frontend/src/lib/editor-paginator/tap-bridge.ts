// Bridges pill clicks inside the editor WebView back to React Native.
// Writers can tap an existing eScribe pill (section / header / footnote
// / density) to re-open the eScribe Tools modal in edit mode instead
// of deleting and re-inserting it.
//
// Mechanism
// ---------
// 1. The bridge installs a single capture-phase click handler on the
//    document; when it finds a `[data-mee-cmd]` ancestor it tags that
//    pill with `data-mee-edit-request="1"` and dispatches an `input`
//    event on the editable body so pell-rich-editor fires its
//    `onChange` callback.
// 2. React side detects the request flag in the next onChange payload,
//    parses the pill's attributes and opens the modal pre-filled.
// 3. On commit, the modal reports the editing pill id back to the
//    editor, which injects a small snippet to replace that pill's
//    DOM with the new HTML (preserving position). The transient
//    `data-mee-edit-request` flag is stripped either way.
//
// Idempotency: the bridge checks `window.__meeTapBridgeInstalled` so
// repeated injections (e.g. on hot reload) only wire listeners once.

export const TAP_BRIDGE_SCRIPT = `(() => {
  try {
    if (window.__meeTapBridgeInstalled) return;
    window.__meeTapBridgeInstalled = true;

    // Guarantee every eScribe pill has a stable id so React can refer
    // back to the exact DOM node on commit.
    function ensureIds() {
      var pills = document.querySelectorAll(
        '[data-mee-cmd="section"], [data-mee-cmd="header"], ' +
        '[data-mee-cmd="density"], [data-mee-cmd="footnote"]'
      );
      pills.forEach(function(el){
        if (!el.getAttribute('data-mee-pill-id')) {
          el.setAttribute(
            'data-mee-pill-id',
            'p' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)
          );
        }
      });
    }
    ensureIds();

    document.addEventListener('click', function(e){
      var el = e.target;
      // Walk up the ancestor chain looking for an eScribe pill.
      while (el && el !== document.body) {
        if (el.getAttribute) {
          var cmd = el.getAttribute('data-mee-cmd');
          if (cmd === 'section' || cmd === 'header' ||
              cmd === 'footnote' || cmd === 'density') {
            e.preventDefault();
            e.stopPropagation();
            // Clear stale markers from previous taps.
            var olds = document.querySelectorAll('[data-mee-edit-request]');
            olds.forEach(function(p){ p.removeAttribute('data-mee-edit-request'); });
            // Stamp this pill as the one under edit; input event wakes
            // pell's onChange to flush the HTML up to React.
            ensureIds();
            el.setAttribute('data-mee-edit-request', '1');
            // Find the nearest contentEditable ancestor (or body if we're
            // inside pell-rich-editor's iframe body) and dispatch an
            // input event there — that's what React/pell listens to.
            var surface = el;
            while (surface && surface !== document.body) {
              if (surface.isContentEditable) break;
              surface = surface.parentNode;
            }
            if (!surface || !surface.dispatchEvent) surface = document.body;
            surface.dispatchEvent(new Event('input', { bubbles: true }));
            return;
          }
        }
        el = el.parentNode;
      }
    }, true);

    // Run ensureIds on content mutations so freshly inserted pills
    // (from the eScribe modal) also pick up ids immediately.
    var mo = new MutationObserver(function(){ ensureIds(); });
    mo.observe(document.body, { childList: true, subtree: true });
  } catch (e) { /* non-fatal */ }
  true;
})();`;

// Scans HTML for a pill flagged with data-mee-edit-request. Returns
// null if the flag is absent. Returns a parsed descriptor otherwise.
export interface EditRequest {
  pillId: string;
  cmd: "section" | "header" | "footnote" | "density";
  numbering?: string;
  reset?: boolean;
  startAt?: number;
  title?: string;
  text?: string;
  level?: string;
}

export function extractEditRequest(html: string): EditRequest | null {
  if (!/data-mee-edit-request="1"/.test(html)) return null;
  // Find the full tag carrying the edit-request flag. We search for
  // `<span ...data-mee-edit-request...>` or `<sup ...>` for footnotes.
  const re = /<(?:span|sup)[^>]*data-mee-edit-request="1"[^>]*>/i;
  const m = html.match(re);
  if (!m) return null;
  const tag = m[0];
  const cmdMatch = tag.match(/data-mee-cmd="([^"]+)"/i);
  const idMatch = tag.match(/data-mee-pill-id="([^"]+)"/i);
  if (!cmdMatch || !idMatch) return null;
  const cmd = cmdMatch[1] as EditRequest["cmd"];
  const pillId = idMatch[1];
  const out: EditRequest = { pillId, cmd };
  const grab = (k: string) => {
    const m2 = tag.match(new RegExp(`${k}="([^"]*)"`, "i"));
    return m2 ? m2[1] : undefined;
  };
  if (cmd === "section") {
    out.numbering = grab("data-mee-numbering") ?? "1";
    out.reset = grab("data-mee-reset") === "1";
    const sa = grab("data-mee-start");
    out.startAt = sa ? parseInt(sa, 10) : undefined;
    const t = grab("data-mee-title");
    if (t) out.title = decode(t);
  } else if (cmd === "header") {
    out.text = decode(grab("data-mee-text") ?? "");
  } else if (cmd === "footnote") {
    out.text = decode(grab("data-mee-text") ?? "");
  } else if (cmd === "density") {
    out.level = grab("data-mee-level") ?? "comfortable";
  }
  return out;
}

function decode(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

// Build a snippet to replace the pill with the given id. Also strips
// any lingering edit-request markers so the DOM returns to a clean
// state before the next tap.
export function buildReplacePillScript(pillId: string, newHtml: string): string {
  // Escape the HTML string so it can live inside a JS single-quoted
  // template without breaking the injection.
  const safe = newHtml
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\n/g, "\\n");
  return `(() => {
    try {
      var all = document.querySelectorAll('[data-mee-pill-id="${pillId}"]');
      all.forEach(function(el){
        var holder = document.createElement('span');
        holder.innerHTML = '${safe}';
        var frag = document.createDocumentFragment();
        while (holder.firstChild) frag.appendChild(holder.firstChild);
        el.parentNode && el.parentNode.replaceChild(frag, el);
      });
      // Clean up any dangling edit-request flags.
      document.querySelectorAll('[data-mee-edit-request]').forEach(function(p){
        p.removeAttribute('data-mee-edit-request');
      });
      document.body.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (e) { /* non-fatal */ }
    true;
  })();`;
}

// Strip the transient edit-request flag from an HTML string so
// scheduled saves don't persist the tap marker.
export function stripEditRequest(html: string): string {
  return html.replace(/\s+data-mee-edit-request="1"/gi, "");
}
