// "Saved · Xs ago" label hook.
//
// Encapsulates both the 5-second re-render timer AND the formatting
// logic so the sticky editor subbar only needs to render the string.
// The hook uses the i18n catalog for every visible fragment —
// consumers pass their `useT()` instance in.

import { useEffect, useState } from "react";

type T = (key: string, params?: Record<string, unknown>) => string;

export interface SaveStatusInput {
  /** True while a save round-trip is in flight. */
  saving: boolean;
  /** When the last successful save completed (null before the first). */
  lastSavedAt: Date | null;
  /** The `useT()` instance from the parent so copy stays translated. */
  t: T;
}

/**
 * Returns a translated "Saved · Xs ago" style label that re-renders
 * itself every 5 seconds so the age stays fresh without the caller
 * having to own the timer.
 */
export function useSaveStatusLabel({
  saving,
  lastSavedAt,
  t,
}: SaveStatusInput): string {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  if (saving) return t("editor.saveStatus.saving");
  if (!lastSavedAt) return t("editor.saveStatus.allSaved");
  const secs = Math.max(0, Math.floor((now - lastSavedAt.getTime()) / 1000));
  if (secs < 5) return t("editor.saveStatus.justNow");
  if (secs < 60) return t("editor.saveStatus.secondsAgo", { secs });
  const mins = Math.floor(secs / 60);
  if (mins < 60) return t("editor.saveStatus.minutesAgo", { mins });
  return t("editor.saveStatus.at", {
    time: lastSavedAt.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
  });
}

/**
 * Small pure helper for the title warning row — returns `null` when
 * the title is fine, or a `{ reason, chars }` object that drives the
 * i18n copy in the warn chip. Extracted so the editor doesn't have
 * to inline the `[<>:"/\\|?*]` character class in its render body.
 */
export function describeTitleValidation(title: string): {
  invalidChars: string[] | null;
  tooLong: boolean;
} {
  const match = title.match(/[<>:"/\\|?*]/g);
  return {
    invalidChars: match && match.length ? Array.from(match) : null,
    tooLong: title.length > 120,
  };
}
