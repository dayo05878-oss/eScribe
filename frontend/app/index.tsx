// Root — every cold launch lands on /start. From there:
//   • First-run writers walk the marketing spiel → /versions → /eula → /(tabs)
//   • Returning writers pick Home / Versions / Close from /start
//
// This replaces the previous "redirect to /(tabs) + TrialGate overlay"
// which produced the split-screen paywall bug.
import { Redirect } from "expo-router";

export default function Index() {
  return <Redirect href="/start" />;
}
