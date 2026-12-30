import React from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  Fraunces_400Regular,
  Fraunces_600SemiBold,
  Fraunces_700Bold,
  useFonts,
} from "@expo-google-fonts/fraunces";
import { LIGHT_THEME } from "@vidya-sarthi/config";
import { VsNativeLoadingState } from "@vidya-sarthi/ui/native";
import { AuthProvider } from "./src/context/AuthContext";
import { RootNavigator } from "./src/navigation/RootNavigator";

export default function App() {
  const [fontsLoaded] = useFonts({
    Fraunces: Fraunces_400Regular,
    "Fraunces-SemiBold": Fraunces_600SemiBold,
    "Fraunces-Bold": Fraunces_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <SafeAreaProvider style={{ backgroundColor: LIGHT_THEME.backgroundPrimary }}>
        <VsNativeLoadingState label="Preparing Vidya Sarthi typography…" />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor={LIGHT_THEME.surfaceBrand} />
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
