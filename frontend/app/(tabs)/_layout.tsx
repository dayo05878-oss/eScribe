import Feather from "@react-native-vector-icons/feather";
import { Tabs } from "expo-router";
import { Platform } from "react-native";

import { useBackground } from "@/src/lib/background";
import { colors } from "@/src/theme";

export default function TabLayout() {
  const { tabBar } = useBackground();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brandPrimary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: tabBar,
          borderTopColor: colors.border,
          borderTopWidth: 0.5,
          ...(Platform.OS === "web" ? { height: 64 } : {}),
        },
        tabBarItemStyle: { alignSelf: "center" },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "500" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Documents",
          tabBarIcon: ({ color, size }) => <Feather name="file-text" color={color} size={size} />,
          tabBarButtonTestID: "tab-documents",
        }}
      />
      <Tabs.Screen
        name="fonts"
        options={{
          title: "Fonts",
          tabBarIcon: ({ color, size }) => <Feather name="type" color={color} size={size} />,
          tabBarButtonTestID: "tab-fonts",
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => <Feather name="settings" color={color} size={size} />,
          tabBarButtonTestID: "tab-settings",
        }}
      />
    </Tabs>
  );
}
