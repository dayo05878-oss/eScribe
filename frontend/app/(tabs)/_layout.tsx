import Feather from "@react-native-vector-icons/feather";
import { Tabs } from "expo-router";
import RetroCarIcon from "@/src/components/retro-car-icon";
import { Platform, StyleSheet, Text, View } from "react-native";

import { useBackground } from "@/src/lib/background";
import { useUpdateReady } from "@/src/lib/updates-store";
import { colors } from "@/src/theme";

// Custom tab icon with a step-number badge for the wizard tabs.
function StepIcon({
  step,
  name,
  color,
  size,
}: {
  step: string;
  name: string;
  color: string;
  size: number;
}) {
  return (
    <View style={styles.iconWrap}>
      <View style={[styles.stepBadge, { backgroundColor: color }]}>
        <Text style={styles.stepBadgeText}>{step}</Text>
      </View>
      <Feather name={name as any} color={color} size={size} />
    </View>
  );
}

// Settings icon with an optional red "update ready" dot. The dot is
// intentionally small and unlabeled — the writer already gets a full
// alert on cold launch; this is just the ambient reminder.
function SettingsIcon({ color, size }: { color: string; size: number }) {
  const updateReady = useUpdateReady();
  return (
    <View style={styles.iconWrap}>
      <Feather name="settings" color={color} size={size} />
      {updateReady ? (
        <View style={styles.updateDot} testID="tab-settings-update-dot" />
      ) : null}
    </View>
  );
}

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
        name="documents"
        options={{
          title: "Documents",
          tabBarIcon: ({ color, size }) => (
            <StepIcon step="1" name="file-text" color={color} size={size} />
          ),
          tabBarButtonTestID: "tab-documents",
        }}
      />
      <Tabs.Screen
        name="environment"
        options={{
          title: "Environment",
          tabBarIcon: ({ color, size }) => (
            <StepIcon step="2" name="layers" color={color} size={size} />
          ),
          tabBarButtonTestID: "tab-environment",
        }}
      />
      <Tabs.Screen
        name="fonts"
        options={{
          title: "Fonts",
          tabBarIcon: ({ color, size }) => (
            <StepIcon step="3" name="type" color={color} size={size} />
          ),
          tabBarButtonTestID: "tab-fonts",
        }}
      />
      <Tabs.Screen
        name="cover-options"
        options={{
          title: "Covers",
          tabBarIcon: ({ color, size }) => (
            <StepIcon step="4" name="bookmark" color={color} size={size} />
          ),
          tabBarButtonTestID: "tab-cover-options",
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: "Drive",
          tabBarIcon: ({ color, size }) => (
            <RetroCarIcon size={size} color={color} />
          ),
          tabBarButtonTestID: "tab-drive",
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color, size }) => <SettingsIcon color={color} size={size} />,
          tabBarButtonTestID: "tab-settings",
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  stepBadge: {
    position: "absolute",
    top: -6,
    right: -10,
    minWidth: 14,
    height: 14,
    borderRadius: 7,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  stepBadgeText: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "700",
    lineHeight: 12,
  },
  updateDot: {
    position: "absolute",
    top: -3,
    right: -5,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E53935",
    borderWidth: 1,
    borderColor: "#FFFFFF",
    zIndex: 2,
  },
});
