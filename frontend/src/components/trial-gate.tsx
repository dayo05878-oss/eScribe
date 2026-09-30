// Hard paywall gate. Rendered over every screen when the writer has no
// licence yet — i.e. they've accepted the EULA but not purchased any tier.
// Non-dismissible: the only way out is Buy or Restore.
//
// Note (June 2026): the previous "10-day Blueprint trial" flow was
// retired — writers found the trial-dashboard's "docs / words written"
// counter on their own devices spooky (felt like they were being
// monitored). First-launch is now EULA → paywall → in.

import { useCallback } from "react";
import { usePathname } from "expo-router";
import { View } from "react-native";

import { Paywall } from "@/src/components/paywall";
import { useLicense } from "@/src/lib/license";

export function TrialGate({ children }: { children: React.ReactNode }) {
  const lic = useLicense();
  const pathname = usePathname();

  // A no-op close handler for the gate variant — the modal is
  // undismissible; onClose is only triggered internally by a
  // successful purchase or restore inside the paywall.
  const noop = useCallback(() => {}, []);

  // Never gate the first-run flow (EULA + onboarding tour) or the
  // in-app EULA viewer — writers need those routes to physically reach
  // the paywall's "Buy" and "Restore" buttons, and having the gate
  // slide over them blanks the tour behind a modal the writer can
  // never dismiss. The gate is only relevant once the writer lands
  // inside (tabs) or the editor.
  const path = pathname ?? "";
  const isPreGateRoute =
    path === "/eula" ||
    path.startsWith("/eula") ||
    path === "/onboarding" ||
    path.startsWith("/onboarding");

  // While we're still figuring out the license state, render the app.
  // We deliberately don't blank the screen — the underlying UI is
  // useful (writer can read what they have) and hiding it just for a
  // ~200ms IAP check feels worse than briefly seeing the tabs.
  const showGate =
    !isPreGateRoute &&
    !lic.loading &&
    !lic.hasLicense &&
    (lic.reason === "no_license" || lic.reason === "basic_trial_expired");

  return (
    <View style={{ flex: 1 }}>
      {children}
      {showGate ? (
        <Paywall
          visible
          onClose={noop}
          dismissible={false}
          highlightTier="blueprint"
          gateHeader={{
            eyebrow: "UNLOCK MEE",
            title: "Pick a version to start writing",
            hint:
              "Buy Blueprint for $9.99 to unlock the full writing app, pick a higher tier for more features, or restore an existing purchase.",
          }}
        />
      ) : null}
    </View>
  );
}
