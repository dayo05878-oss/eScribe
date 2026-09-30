// Paywall — retired in the June 2026 flow rebuild.
//
// The old bottom-sheet paywall has been replaced by a full-page
// `/versions` route (see app/versions.tsx). Every existing caller that
// still does:
//     const [showPaywall, setShowPaywall] = useState(false);
//     ...
//     <Modal><Paywall visible={showPaywall} onClose={...} /></Modal>
// continues to compile against this shim. When `visible` flips to
// true we navigate to `/versions` (opening it as a full page) and
// immediately call `onClose()` so the parent's modal never actually
// draws. Highlighting a specific tier is preserved via the query
// string.
//
// New code should skip this shim entirely and call:
//     router.push("/versions?firstRun=0")
// directly.

import { useEffect } from "react";
import { router } from "expo-router";

import type { Tier } from "@/src/lib/iap";

export function Paywall({
  visible,
  onClose,
  highlightTier,
}: {
  visible: boolean;
  onClose: () => void;
  highlightTier?: Tier;
  // Legacy props kept for backwards-compat with older call sites.
  // They no longer do anything under the new /versions flow.
  dismissible?: boolean;
  gateHeader?: { eyebrow: string; title: string; hint?: string };
}) {
  useEffect(() => {
    if (!visible) return;
    const params: Record<string, string> = { firstRun: "0" };
    if (highlightTier) params.highlight = highlightTier;
    const qs = new URLSearchParams(params).toString();
    router.push(`/versions?${qs}` as any);
    // Immediately release the caller's modal state so nothing draws
    // behind the freshly pushed full-page route.
    onClose();
  }, [visible, highlightTier, onClose]);

  return null;
}
