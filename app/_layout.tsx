import React, { useEffect } from "react";
import { I18nManager, Text, View, StyleSheet } from "react-native";
import { useRouter, useSegments, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppProvider, useApp } from "../src/context/AppContext";
import { Colors } from "../src/theme/colors";

if (!I18nManager.isRTL) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
}

function RootNavigator() {
  const router = useRouter();
  const segments = useSegments();
  const { currentUser, loading, firestoreError } = useApp();

  useEffect(() => {
    if (loading) return;
    const inLoginScreen = segments[0] === "login";
    if (!currentUser.id && !inLoginScreen) {
      router.replace("/login");
    } else if (currentUser.id && inLoginScreen) {
      router.replace("/(tabs)");
    }
  }, [currentUser.id, loading, segments, router]);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      {firestoreError ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{firestoreError}</Text>
        </View>
      ) : null}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: {
            backgroundColor: Colors.background,
            direction: "rtl",
          },
        }}
      >
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  useEffect(() => {
    I18nManager.allowRTL(true);
    I18nManager.forceRTL(true);
  }, []);

  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  errorBanner: {
    backgroundColor: Colors.dangerLight,
    borderBottomWidth: 1,
    borderBottomColor: Colors.danger,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorBannerText: {
    color: Colors.danger,
    fontSize: 12,
    fontWeight: "700",
    textAlign: "right",
  },
});
