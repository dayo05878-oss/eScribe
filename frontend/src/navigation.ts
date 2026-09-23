// Single source of truth for whether the app renders NativeTabs (iOS 26+)
// or the classic JS <Tabs>. Used by the tabs layout and by every tab screen
// to compute bottom chrome insets.

import { Platform } from "react-native";

export const usesNativeTabs =
  Platform.OS === "ios" && parseInt(String(Platform.Version), 10) >= 26;
