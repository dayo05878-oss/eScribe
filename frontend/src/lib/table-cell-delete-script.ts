// In-editor "delete row / column" long-press affordance for tables.
//
// This module returns a **self-installing** JS snippet you can drop into
// the editor via `RichEditor.injectJavascript(...)` (native) or evaluate
// straight in the DOM (web via `WebEditor`).
//
// UX:
//   * Long-press (or right-click) a `<td>` / `<th>` → a tiny floating
//     card appears anchored to the cell with two buttons: "Delete row"
//     and "Delete column".
//   * If deleting the row/col would empty the whole table, the entire
//     `<table>` is removed instead (safer than leaving an orphan 0×0).
//   * Tapping outside the card, or scrolling, dismisses it.
//
// The script is idempotent — calling it twice just re-uses the existing
// listeners and overlay node.

const SCRIPT = String.raw`
(function(){
  if (window.__meeTableCellDelete__) return;
  window.__meeTableCellDelete__ = true;

  var overlay = null;
  var currentCell = null;
  var pressTimer = null;
  var pressPoint = null;

  function fireInput() {
    var editable = document.querySelector("[contenteditable=true]") || document.body;
    if (editable) {
      try {
        editable.dispatchEvent(new Event("input", { bubbles: true }));
      } catch (e) {}
    }
  }

  function closestCell(node) {
    while (node && node.nodeName !== "TD" && node.nodeName !== "TH") {
      node = node.parentNode;
    }
    return node;
  }

  function hideOverlay() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
    currentCell = null;
  }

  function deleteRow(cell) {
    var tr = cell.parentNode;
    var table = tr && tr.closest && tr.closest("table");
    if (!table || !tr) return;
    var rows = table.querySelectorAll("tr");
    if (rows.length <= 1) {
      table.parentNode && table.parentNode.removeChild(table);
    } else {
      tr.parentNode.removeChild(tr);
    }
    fireInput();
  }

  function deleteColumn(cell) {
    var tr = cell.parentNode;
    var table = tr && tr.closest && tr.closest("table");
    if (!table) return;
    var idx = -1;
    for (var i = 0; i < tr.children.length; i++) {
      if (tr.children[i] === cell) { idx = i; break; }
    }
    if (idx === -1) return;
    var trs = table.querySelectorAll("tr");
    // First row's column count — if only one col, remove the whole table.
    if (trs[0] && trs[0].children.length <= 1) {
      table.parentNode && table.parentNode.removeChild(table);
      fireInput();
      return;
    }
    for (var r = 0; r < trs.length; r++) {
      if (trs[r].children[idx]) trs[r].removeChild(trs[r].children[idx]);
    }
    fireInput();
  }

  function showOverlay(cell) {
    hideOverlay();
    currentCell = cell;
    var rect = cell.getBoundingClientRect();
    overlay = document.createElement("div");
    overlay.setAttribute("data-mee-table-menu", "1");
    overlay.style.cssText = [
      "position:fixed",
      "left:" + Math.min(window.innerWidth - 210, Math.max(8, rect.left)) + "px",
      "top:" + (rect.bottom + 6) + "px",
      "z-index:2147483647",
      "background:#1B1B1A",
      "color:#FDFCF8",
      "border-radius:10px",
      "box-shadow:0 8px 24px rgba(0,0,0,0.35)",
      "padding:6px",
      "display:flex",
      "gap:4px",
      "font:600 12px -apple-system,BlinkMacSystemFont,sans-serif",
      "user-select:none",
      "-webkit-user-select:none"
    ].join(";");

    function btn(label, onClick) {
      var b = document.createElement("button");
      b.textContent = label;
      b.style.cssText = [
        "background:transparent",
        "color:inherit",
        "border:0",
        "padding:8px 12px",
        "border-radius:6px",
        "cursor:pointer",
        "font:inherit"
      ].join(";");
      b.addEventListener("mouseenter", function(){ b.style.background = "rgba(255,255,255,0.12)"; });
      b.addEventListener("mouseleave", function(){ b.style.background = "transparent"; });
      b.addEventListener("click", function(ev){
        ev.preventDefault();
        ev.stopPropagation();
        onClick();
        hideOverlay();
      });
      b.addEventListener("touchstart", function(ev){ ev.stopPropagation(); }, { passive: true });
      return b;
    }
    overlay.appendChild(btn("\u25AC Delete row", function(){ deleteRow(cell); }));
    overlay.appendChild(btn("\u25AF Delete column", function(){ deleteColumn(cell); }));
    document.body.appendChild(overlay);
  }

  // --- Long-press detection -----------------------------------------------
  function onTouchStart(e) {
    var t = e.touches ? e.touches[0] : e;
    var cell = closestCell(t.target);
    if (!cell) return;
    pressPoint = { x: t.clientX, y: t.clientY };
    clearTimeout(pressTimer);
    pressTimer = setTimeout(function(){
      if (cell) showOverlay(cell);
    }, 500);
  }
  function onTouchMove(e) {
    if (!pressPoint) return;
    var t = e.touches ? e.touches[0] : e;
    if (Math.hypot(t.clientX - pressPoint.x, t.clientY - pressPoint.y) > 10) {
      clearTimeout(pressTimer);
      pressPoint = null;
    }
  }
  function onTouchEnd() {
    clearTimeout(pressTimer);
    pressPoint = null;
  }
  // --- Context menu (right-click on desktop / long-press on some mobiles) --
  function onContextMenu(e) {
    var cell = closestCell(e.target);
    if (!cell) return;
    e.preventDefault();
    showOverlay(cell);
  }
  // --- Global dismiss ------------------------------------------------------
  function onDocMouseDown(e) {
    if (!overlay) return;
    if (overlay.contains(e.target)) return;
    hideOverlay();
  }
  function onScroll() { hideOverlay(); }

  document.addEventListener("touchstart", onTouchStart, { passive: true });
  document.addEventListener("touchmove", onTouchMove, { passive: true });
  document.addEventListener("touchend", onTouchEnd, { passive: true });
  document.addEventListener("touchcancel", onTouchEnd, { passive: true });
  document.addEventListener("contextmenu", onContextMenu);
  document.addEventListener("mousedown", onDocMouseDown);
  window.addEventListener("scroll", onScroll, true);
})();
true;
`;

/** Self-installing script; safe to inject repeatedly. */
export const tableCellDeleteScript = SCRIPT;
