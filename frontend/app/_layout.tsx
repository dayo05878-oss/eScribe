import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import { LogBox, StatusBar } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { BootSplash } from "@/src/components/boot-splash";
import { ErrorBoundary } from "@/src/components/error-boundary";
import { AuthProvider } from "@/src/lib/auth";
import { useAutoLock } from "@/src/lib/auto-lock";
import { BackgroundProvider } from "@/src/lib/background";
import { initIAP } from "@/src/lib/iap";
import { WriterPrefsProvider } from "@/src/lib/writer-prefs";
import { queryClient } from "@/src/query-client";

LogBox.ignoreAllLogs(true);

export default function RootLayout() {
  const [splashDone, setSplashDone] = useState(false);
  useAutoLock();

  useEffect(() => {
    // Initialise RevenueCat on native builds — no-op on web / Expo Go
    // (falls back to the local mock so preview keeps working).
    void initIAP();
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
                    <Stack
                      screenOptions={{
                        headerShown: false,
                      }}
                    />
                    {!splashDone ? (
                      <BootSplash onDone={() => setSplashDone(true)} />
                    ) : null}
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
