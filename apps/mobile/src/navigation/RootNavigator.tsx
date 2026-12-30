import React, { useEffect, useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { LIGHT_THEME, TYPOGRAPHY_TOKENS } from "@vidya-sarthi/config";
import { useMobileAuth } from "../context/AuthContext";
import { ChangePasswordScreen } from "../screens/ChangePasswordScreen";
import { DiscoverTeachersScreen } from "../screens/DiscoverTeachersScreen";
import { FeesAndSupportScreen } from "../screens/FeesAndSupportScreen";
import { ForgotPasswordScreen } from "../screens/ForgotPasswordScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { NotificationsScreen } from "../screens/NotificationsScreen";
import { OnboardingScreen } from "../screens/OnboardingScreen";
import { RoleHomeScreen } from "../screens/RoleHomeScreen";
import { SessionAttendanceScreen } from "../screens/SessionAttendanceScreen";
import { SplashScreen } from "../screens/SplashScreen";

export type RootStackParamList = {
  Onboarding: undefined;
  Login: { portal?: "STUDENT" | "TEACHER" | "ADMIN" } | undefined;
  ForgotPassword: undefined;
  ChangePassword: undefined;
  RoleHome: undefined;
  DiscoverTeachers: undefined;
  SessionAttendance: undefined;
  Notifications: undefined;
  FeesAndSupport: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { user, loading, hasSeenOnboarding } = useMobileAuth();
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSplashDone(true), 1800);
    return () => clearTimeout(timer);
  }, []);

  if (loading || !splashDone) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: LIGHT_THEME.surfaceBrand },
          headerTintColor: LIGHT_THEME.textOnBrand,
          headerTitleStyle: {
            fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
            fontWeight: "700",
          },
          contentStyle: { backgroundColor: LIGHT_THEME.backgroundPrimary },
        }}
      >
        {!user ? (
          <>
            {!hasSeenOnboarding ? (
              <Stack.Screen
                name="Onboarding"
                component={OnboardingScreen}
                options={{ headerShown: false }}
              />
            ) : null}
            <Stack.Screen
              name="Login"
              component={LoginScreen}
              options={{ title: "Vidya Sarthi · Sign In" }}
            />
            <Stack.Screen
              name="ForgotPassword"
              component={ForgotPasswordScreen}
              options={{ title: "Password Recovery" }}
            />
          </>
        ) : user.mustChangePassword ? (
          <Stack.Screen
            name="ChangePassword"
            component={ChangePasswordScreen}
            options={{ title: "Update Initial Password" }}
          />
        ) : (
          <>
            <Stack.Screen
              name="RoleHome"
              component={RoleHomeScreen}
              options={{ title: `Vidya Sarthi · ${user.role}` }}
            />
            <Stack.Screen
              name="DiscoverTeachers"
              component={DiscoverTeachersScreen}
              options={{ title: "Find Tutors" }}
            />
            <Stack.Screen
              name="SessionAttendance"
              component={SessionAttendanceScreen}
              options={{ title: "Tuition Attendance" }}
            />
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
              options={{ title: "Notifications" }}
            />
            <Stack.Screen
              name="FeesAndSupport"
              component={FeesAndSupportScreen}
              options={{ title: "Fees & Support" }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
