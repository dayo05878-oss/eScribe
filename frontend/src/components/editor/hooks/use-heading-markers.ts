// Heading-break markers for the web editor's chunky orange scrollbar.
//
// We scan the contentEditable surface for H1/H2/H3 after each edit
// and map their offsets to [0..1] fractions of the scroll range, so
// the chunky scrollbar can paint them as dark notches on its orange
// track — writers see where every chapter lives at a glance.
//
// Native platforms return an empty marker array (the rail is a
// web-only affordance), so consumers can wire this up unconditionally.

import { useEffect, useState } from "react";
import { Platform } from "react-native";

/**
 * Returns the current [0..1] scroll fractions of every H1/H2/H3 in
 * the web editor's contentEditable surface. Re-runs whenever the
 * provided `htmlKey` changes (typically the latest HTML or a
 * low-cardinality hash of it).
 */
export function useHeadingMarkers(htmlKey: string): number[] {
  const [markers, setMarkers] = useState<number[]>([]);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    let rafId = 0;
    const scan = () => {
      try {
        const surface = document.querySelector<HTMLDivElement>(
          '[data-testid="web-editor-surface"]',
        );
        // Walk upward to find the nearest scrollable ancestor — that's
        // the ScrollView the chunky bar is attached to and the frame
        // we want percentages against.
        let scrollEl: HTMLElement | null = surface;
        while (scrollEl && scrollEl !== document.body) {
          const s = window.getComputedStyle(scrollEl);
          if (
            (s.overflowY === "auto" || s.overflowY === "scroll") &&
            scrollEl.scrollHeight > scrollEl.clientHeight
          )
            break;
          scrollEl = scrollEl.parentElement;
        }
        if (!surface || !scrollEl || scrollEl === document.body) {
          setMarkers([]);
          return;
        }
        const total = scrollEl.scrollHeight - scrollEl.clientHeight;
        if (total <= 0) {
          setMarkers([]);
          return;
        }
        const scrollRect = scrollEl.getBoundingClientRect();
        const heads = Array.from(
          surface.querySelectorAll<HTMLElement>("h1,h2,h3"),
        );
        const next = heads
          .map((h) => {
            const r = h.getBoundingClientRect();
            const offsetFromTop =
              r.top - scrollRect.top + scrollEl.scrollTop;
            return Math.max(0, Math.min(1, offsetFromTop / total));
          })
          .filter((v, i, arr) => arr.indexOf(v) === i);
        setMarkers(next);
      } catch {
        setMarkers([]);
      }
    };
    const schedule = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(scan);
    };
    schedule();
    // Second pass once layout has settled — catches the case where
    // the initial scrollHeight doesn't include images that resolve
    // a tick after mount.
    const t = setTimeout(schedule, 400);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(t);
    };
  }, [htmlKey]);

  return markers;
}
