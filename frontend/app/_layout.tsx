// Root layout. Wires up all app-wide providers, kicks off the OTA
// update poller, and mounts the Stack navigator. As of the June 2026
// flow rebuild there is NO paywall gate here — every launch lands on
// /start (via app/index.tsx) which then routes forward to /versions,
// /eula, or /(tabs) depending on license + EULA state. Keeping the
// gate out of the root eliminates the "grey band between the tab bar
// and a partial-height paywall sheet" bug entirely.

import * as Updates from "expo-updates";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import { LogBox, StatusBar, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { BootSplash } from "@/src/components/boot-splash";
import { ErrorBoundary } from "@/src/components/error-boundary";
import { AuthProvider } from "@/src/lib/auth";
import { useAutoLock } from "@/src/lib/auto-lock";
import { BackgroundProvider } from "@/src/lib/background";
import { initIAP } from "@/src/lib/iap";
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
  useAutoLock();

  useEffect(() => {
    void initIAP();
    void pollForOtaUpdate();
  }, []);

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
                      <Stack screenOptions={{ headerShown: false }} />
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
