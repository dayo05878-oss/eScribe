// Space — thin haptics helper.
// -----------------------------------------------------------------
// Tiny wrapper over `expo-haptics` that is a no-op on web (haptics
// aren't available in the browser) and silently swallows errors on
// native. Keeping it dumb so call sites can fire haptics without
// needing try/catch at every site.

import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

export type HapticKind =
  | "light"
  | "medium"
  | "heavy"
  | "warn"
  | "error"
  | "success";

export function haptic(kind: HapticKind) {
  if (Platform.OS === "web") return;
  try {
    switch (kind) {
      case "light":
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case "medium":
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case "heavy":
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        break;
      case "warn":
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case "error":
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
      case "success":
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
    }
  } catch {
    // never fatal
  }
}

// Selection-style nudge; used for the launch rumble ticks on
// native so the pod feels like it's shaking.
export function hapticSelection() {
  if (Platform.OS === "web") return;
  try {
    Haptics.selectionAsync();
  } catch {
    // never fatal
  }
}
