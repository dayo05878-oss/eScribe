// Pathname watcher that lives at the root layout and feeds every
// navigation change into `recordVisit`. Rendered as a sibling of the
// Stack so it owns no visible UI — just an effect.

import { usePathname } from "expo-router";
import { useEffect } from "react";

import { recordVisit } from "@/src/lib/nav-history";

export function NavHistoryTracker() {
  const path = usePathname();
  useEffect(() => {
    recordVisit(path);
  }, [path]);
  return null;
}
