import React from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Tabs, usePathname, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors } from "../../src/theme/colors";
import { useApp } from "../../src/context/AppContext";

interface TabItem {
  name: string;
  title: string;
  href: string;
}

const TAB_ITEMS: TabItem[] = [
  { name: "index", title: "לוח", href: "/(tabs)" },
  { name: "requests", title: "בקשות", href: "/(tabs)/requests" },
  { name: "delegation", title: "האצלות", href: "/(tabs)/delegation" },
  { name: "stats", title: "סטט׳", href: "/(tabs)/stats" },
  { name: "notes", title: "הערות", href: "/(tabs)/notes" },
  { name: "personal", title: "אישי", href: "/(tabs)/personal" },
];

function TopHeader() {
  const insets = useSafeAreaInsets();
  const { currentUser } = useApp();

  return (
    <View
      style={[styles.topHeader, { paddingTop: Math.max(insets.top, 8) + 4 }]}
    >
      <View style={styles.brandGroup}>
        <View style={styles.onlineDot} />
        <Text style={styles.appTitle}>מבחני ישיבה</Text>
        <View style={styles.userBadge}>
          <Text style={styles.userBadgeText}>{currentUser.name}</Text>
        </View>
      </View>
    </View>
  );
}

function CompactBottomTabBar() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();

  const bottomInset = Math.max(insets.bottom, 12);

  const isRouteActive = (item: TabItem) => {
    if (item.name === "index") {
      return (
        pathname === "/" || pathname === "/index" || pathname === "/(tabs)"
      );
    }
    return pathname.endsWith(`/${item.name}`);
  };

  return (
    <View
      style={[
        styles.bottomWrapper,
        { paddingBottom: bottomInset },
      ]}
    >
      <View style={styles.tabRow}>
        {TAB_ITEMS.map((item) => {
          const isFocused = isRouteActive(item);

          return (
            <TouchableOpacity
              key={item.name}
              onPress={() => {
                if (!isFocused) {
                  router.navigate(item.href as never);
                }
              }}
              activeOpacity={0.82}
              style={[styles.tabBtn, isFocused && styles.tabBtnActive]}
            >
              <Text style={[styles.tabText, isFocused && styles.tabTextActive]}>
                {item.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const renderTabBar = () => <CompactBottomTabBar />;

export default function TabsLayout() {
  return (
    <View style={styles.screenRoot}>
      <TopHeader />
      <Tabs
        tabBar={renderTabBar}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: Colors.background },
        }}
      >
        <Tabs.Screen name="index" options={{ title: "לוח" }} />
        <Tabs.Screen name="requests" options={{ title: "בקשות" }} />
        <Tabs.Screen name="delegation" options={{ title: "האצלות" }} />
        <Tabs.Screen name="stats" options={{ title: "סטט׳" }} />
        <Tabs.Screen name="notes" options={{ title: "הערות" }} />
        <Tabs.Screen name="personal" options={{ title: "אישי" }} />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topHeader: {
    backgroundColor: Colors.background,
    paddingHorizontal: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  brandGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.gold,
  },
  appTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: Colors.navy,
  },
  userBadge: {
    backgroundColor: Colors.cardMuted,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  userBadgeText: {
    fontSize: 11,
    fontWeight: "600",
    color: Colors.brown,
  },
  bottomWrapper: {
    backgroundColor: Colors.background,
    paddingHorizontal: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  tabRow: {
    flexDirection: "row",
    gap: 5,
  },
  tabBtn: {
    flex: 1,
    backgroundColor: Colors.card,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  tabBtnActive: {
    backgroundColor: Colors.navy,
    borderColor: Colors.navy,
  },
  tabText: {
    fontSize: 13,
    fontWeight: "700",
    color: Colors.navy,
  },
  tabTextActive: {
    color: "#ffffff",
  },
});