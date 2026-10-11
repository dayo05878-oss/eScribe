// Lightweight navigation history tracker that lets us wire a
// "forward" button alongside the standard back arrow. Expo Router /
// React Navigation only models a single back stack by convention,
// which means tapping back and then changing your mind leaves the
// writer stranded — the previous screen is gone. This module keeps a
// parallel forward stack so a dedicated UI control can send them one
// step the other way.
//
// Model
// -----
//   `backStack`     — routes we have visited BEFORE the current one.
//   `current`       — the route we are on right now.
//   `forwardStack`  — routes we were on BEFORE a back press. The top
//                     of this stack is the next destination for a
//                     forward tap.
//
// Everything is updated from a single `recordVisit(path)` call driven
// by `usePathname()` at the root layout. The call looks at the last
// user "intent" (set by `goBack()` / `goForward()`) and routes the
// previous `current` to the correct stack. A normal navigation
// (fresh push, replace, tab change) clears the forward stack — the
// branch the writer backed away from is no longer reachable.
//
// Scoping
// -------
// The tracker is global by design: the same forward affordance works
// across tabs, modal screens, EULA / About / Versions / Security.
// Routes beginning with "/editor/" are IGNORED so hopping into and
// out of a document edit does not fill the forward stack with
// unrelated things.

import { router } from "expo-router";
import { useEffect, useState } from "react";

type Action = "back" | "forward" | "push" | null;

const state = {
  backStack: [] as string[],
  current: null as string | null,
  forwardStack: [] as string[],
};
let lastAction: Action = null;

const listeners = new Set<() => void>();
function emit() {
  listeners.forEach((fn) => fn());
}

function isTrackable(path: string | null | undefined): boolean {
  if (!path) return false;
  // Don't track the actual document edit view — jumping in and out of
  // the editor is a sub-flow, not a page-level navigation.
  if (path.startsWith("/editor/")) return false;
  return true;
}

/**
 * Called from a root-level tracker whenever `usePathname` changes.
 * Reads `lastAction` to figure out how the pathname change happened,
 * then updates the stacks accordingly.
 */
export function recordVisit(path: string) {
  if (!isTrackable(path)) return;
  if (path === state.current) return;

  const prev = state.current;

  if (lastAction === "back") {
    // User tapped our managed back control. The route we were on is
    // now reachable again via forward.
    if (prev) state.forwardStack.push(prev);
  } else if (lastAction === "forward") {
    // Forward tap. The route we were on becomes part of history.
    if (prev) state.backStack.push(prev);
  } else {
    // Fresh push / replace / tab change. Push previous into history,
    // discard any pending forward branch — that path is gone now.
    if (prev) state.backStack.push(prev);
    state.forwardStack = [];
  }

  state.current = path;
  lastAction = null;
  emit();
}

/**
 * Flag the next pathname change as a "back" navigation so
 * `recordVisit` routes the current path into the forward stack. Call
 * this immediately before `router.back()`.
 */
export function markBack() {
  lastAction = "back";
}

/**
 * Pop the top of the forward stack and push it onto the router. Does
 * nothing if the forward stack is empty.
 */
export function goForward() {
  const next = state.forwardStack.pop();
  if (!next) return;
  lastAction = "forward";
  emit(); // forward-button hooks need to re-render disabled immediately
  try {
    router.push(next as any);
  } catch {
    // Route may no longer exist; swallow and surface nothing.
    lastAction = null;
  }
}

/**
 * React hook that returns whether the forward stack is non-empty.
 * Components re-render whenever the stacks mutate.
 */
export function useCanGoForward(): boolean {
  const [, setTick] = useState(0);
  useEffect(() => {
    const l = () => setTick((t) => (t + 1) % 1_000_000);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return state.forwardStack.length > 0;
}

/**
 * Peek at the next forward destination (useful for accessibility
 * labels, screenreader hints etc.). Returns `null` if the stack is
 * empty.
 */
export function peekForward(): string | null {
  return state.forwardStack[state.forwardStack.length - 1] ?? null;
}
