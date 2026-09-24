import * as Updates from "expo-updates";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { LogBox, StatusBar, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { BootSplash } from "@/src/components/boot-splash";
import { ErrorBoundary } from "@/src/components/error-boundary";
import { TrialGate } from "@/src/components/trial-gate";
import { AuthProvider } from "@/src/lib/auth";
import { useAutoLock } from "@/src/lib/auto-lock";
import { BackgroundProvider } from "@/src/lib/background";
import { EULA_VERSION } from "@/src/lib/eula";
import { isEulaCurrent } from "@/src/lib/eula-storage";
import { initIAP } from "@/src/lib/iap";
import { startBasicTrialIfNeeded } from "@/src/lib/license";
import { UpdatesStore } from "@/src/lib/updates-store";
import { WriterPrefsProvider } from "@/src/lib/writer-prefs";
import { queryClient } from "@/src/query-client";

LogBox.ignoreAllLogs(true);

// Kick off an OTA update check on cold launch. This is best-effort —
// on dev / web / Expo Go the call throws and we silently no-op. When
// running from an EAS-produced build with `expo-updates` configured
// (Emergent's Publish flow does this) new JS bundles are fetched here
// and applied on the next launch, or immediately via reloadAsync().
async function pollForOtaUpdate() {
  try {
    if (!Updates.isEnabled) return;
    const check = await Updates.checkForUpdateAsync();
    if (check.isAvailable) {
      await Updates.fetchUpdateAsync();
      // A new bundle is now on disk waiting to be applied. Flip the
      // shared store so the Settings tab renders its "update ready"
      // dot — the writer decides when to reload.
      UpdatesStore.setReady(true);
      // We don't call reloadAsync() automatically — that yanks the app
      // out from under the writer. The bundle will apply on next open.
    }
  } catch {
    // Not available in this environment (dev / preview / Expo Go).
  }
}

export default function RootLayout() {
  const [splashDone, setSplashDone] = useState(false);
  const [eulaChecked, setEulaChecked] = useState(false);
  const [eulaOk, setEulaOk] = useState(false);
  const router = useRouter();
  useAutoLock();

  useEffect(() => {
    void initIAP();
    void pollForOtaUpdate();
    // If the writer has already accepted the EULA from a previous run,
    // make sure the Basic trial countdown is ticking. First-launch
    // starts it right after EULA acceptance (in eula.tsx); this
    // handles the "already accepted, first launch of this build"
    // case so the timer never gets skipped.
    void (async () => {
      const ok = await isEulaCurrent(EULA_VERSION);
      if (ok) await startBasicTrialIfNeeded();
    })();
  }, []);

  useEffect(() => {
    (async () => {
      const ok = await isEulaCurrent(EULA_VERSION);
      setEulaOk(ok);
      setEulaChecked(true);
    })();
  }, []);

  useEffect(() => {
    if (!eulaChecked || !splashDone) return;
    if (!eulaOk) {
      // Push writers onto the read-scroll-accept gate. The gate itself
      // navigates to /(tabs) after acceptance.
      router.replace({ pathname: "/eula", params: { mode: "gate" } });
    }
  }, [eulaChecked, splashDone, eulaOk, router]);

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <BackgroundProvider>
              <WriterPrefsProvider>
                <AuthProvider>
                  <KeyboardProvider>
                    <StatusBar barStyle="dark-content" />
                    <View style={{ flex: 1 }}>
                      <TrialGate>
                        <Stack screenOptions={{ headerShown: false }} />
                      </TrialGate>
                      {!splashDone ? (
                        <BootSplash onDone={() => setSplashDone(true)} />
                      ) : null}
                    </View>
                  </KeyboardProvider>
                </AuthProvider>
              </WriterPrefsProvider>
            </BackgroundProvider>
          </QueryClientProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
