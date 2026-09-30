// TrialGate — retired in the June 2026 flow rebuild.
//
// The old gate rendered a bottom-sheet paywall as a sibling of the
// current screen, which caused the "grey band between the tab bar
// and the paywall sheet" bug on Android. Every launch now goes
// through `/start` (see app/index.tsx) which handles routing to
// `/versions` and `/eula` explicitly, so there is no need for an
// always-on overlay.
//
// This shim stays here as a no-op pass-through so any lingering
// import keeps compiling until callers are migrated.

import { View } from "react-native";

export function TrialGate({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1 }}>{children}</View>;
}
