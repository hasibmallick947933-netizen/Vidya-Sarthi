import React, { useState } from "react";
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  APP_CONFIG,
  BRAND_PALETTE,
  LIGHT_THEME,
  RADIUS_TOKENS,
  SPACING_TOKENS,
  TYPOGRAPHY_TOKENS,
} from "@vidya-sarthi/config";
import { VsNativeBadge, VsNativeButton } from "@vidya-sarthi/ui/native";
import { useMobileAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/RootNavigator";

type Props = NativeStackScreenProps<RootStackParamList, "Onboarding">;
type PortalChoice = "STUDENT" | "TEACHER" | "ADMIN";

const ROLE_OPTIONS: Array<{
  id: PortalChoice;
  title: string;
  ctaLabel: string;
  description: string;
}> = [
  {
    id: "STUDENT",
    title: "Student & Parent",
    ctaLabel: "Continue as Student →",
    description:
      "Discover nearby teachers for Classes 1–12, view profiles, and track attendance.",
  },
  {
    id: "TEACHER",
    title: "Home Teacher",
    ctaLabel: "Continue as Home Teacher →",
    description:
      "Start home sessions, verify presence with photos, and manage your students.",
  },
  {
    id: "ADMIN",
    title: "Super Admin",
    ctaLabel: "Continue as Super Admin →",
    description:
      "Approve student enrolments, onboard teachers, and monitor live sessions.",
  },
];

export function OnboardingScreen({ navigation }: Props) {
  const { markOnboardingComplete } = useMobileAuth();
  const [selectedRole, setSelectedRole] = useState<PortalChoice>("STUDENT");

  const activeOption =
    ROLE_OPTIONS.find((item) => item.id === selectedRole) ?? ROLE_OPTIONS[0]!;

  async function handleContinue() {
    await markOnboardingComplete();
    navigation.replace("Login", { portal: selectedRole });
  }

  function handleTeacherOnboardingInfo() {
    Alert.alert(
      "Admin-Verified Educator Onboarding",
      "For guardian and student safety, Home Teacher accounts (TCHxxxx) cannot be self-registered. Super Admin verifies your qualifications and area first, then creates your educator ID and initial password."
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <Image
            source={require("../../assets/vidya-sarthi-logo.jpg")}
            accessibilityLabel="Vidya Sarthi logo"
            style={styles.brandLogo}
            resizeMode="contain"
          />
          <Text style={styles.brandTitle}>{APP_CONFIG.appName}</Text>
        </View>
        <VsNativeBadge label="Offline Home Tuition" tone="accent" />
      </View>

      <View style={styles.heroPanel}>
        <Image
          source={require("../../assets/welcome-hero.webp")}
          accessibilityLabel="Home tutor guiding a student with textbooks and a laptop"
          style={styles.heroImage}
          resizeMode="cover"
        />
      </View>

      <Text style={styles.title}>Trusted home tuition, verified in person.</Text>
      <Text style={styles.lead}>
        Choose your portal to discover nearby teachers, manage classes 1–12, or oversee live home
        sessions.
      </Text>

      <View style={styles.roleList}>
        {ROLE_OPTIONS.map((option) => {
          const selected = selectedRole === option.id;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setSelectedRole(option.id)}
              style={[styles.roleCard, selected && styles.roleCardSelected]}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.roleTitle, selected && styles.roleTitleSelected]}>
                  {option.title}
                </Text>
                <Text style={styles.roleDesc}>{option.description}</Text>
              </View>
              <View style={[styles.radioCircle, selected && styles.radioCircleSelected]}>
                {selected ? <Text style={styles.radioCheck}>✓</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.ctaStack}>
        <VsNativeButton label={activeOption.ctaLabel} variant="primary" onPress={handleContinue} />
        <VsNativeButton
          label="How Home Teacher Onboarding Works"
          variant="secondary"
          onPress={handleTeacherOnboardingInfo}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: SPACING_TOKENS[5],
    paddingTop: SPACING_TOKENS[10],
    backgroundColor: LIGHT_THEME.backgroundPrimary,
    gap: SPACING_TOKENS[4],
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING_TOKENS[2],
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING_TOKENS[2],
  },
  brandLogo: {
    width: 38,
    height: 38,
    borderRadius: RADIUS_TOKENS.sm,
    backgroundColor: BRAND_PALETTE.surface.lowest,
  },
  brandTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.display,
    fontSize: 22,
    fontWeight: "700",
    color: LIGHT_THEME.surfaceBrand,
  },
  heroPanel: {
    backgroundColor: LIGHT_THEME.backgroundSecondary,
    borderRadius: RADIUS_TOKENS.xl,
    borderWidth: 1,
    borderColor: LIGHT_THEME.borderSubtle,
    overflow: "hidden",
  },
  heroImage: {
    width: "100%",
    height: 190,
  },
  title: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.display,
    fontSize: 28,
    fontWeight: "600",
    color: LIGHT_THEME.surfaceBrand,
  },
  lead: {
    fontSize: 15,
    color: LIGHT_THEME.textSecondary,
    lineHeight: 22,
  },
  roleList: {
    gap: SPACING_TOKENS[3],
  },
  roleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING_TOKENS[3],
    backgroundColor: LIGHT_THEME.surfaceElevated,
    borderRadius: RADIUS_TOKENS.xl,
    borderWidth: 2,
    borderColor: LIGHT_THEME.borderSubtle,
    padding: SPACING_TOKENS[4],
  },
  roleCardSelected: {
    borderColor: LIGHT_THEME.surfaceBrand,
    backgroundColor: LIGHT_THEME.backgroundSecondary,
  },
  roleTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 16,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
  },
  roleTitleSelected: {
    color: LIGHT_THEME.surfaceBrand,
  },
  roleDesc: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 13,
    color: LIGHT_THEME.textSecondary,
    lineHeight: 19,
  },
  radioCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: LIGHT_THEME.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  radioCircleSelected: {
    backgroundColor: LIGHT_THEME.surfaceBrand,
    borderColor: LIGHT_THEME.surfaceBrand,
  },
  radioCheck: {
    color: BRAND_PALETTE.cobalt.onPrimary,
    fontWeight: "700",
    fontSize: 13,
  },
  ctaStack: {
    gap: SPACING_TOKENS[3],
    marginTop: SPACING_TOKENS[2],
    paddingBottom: SPACING_TOKENS[6],
  },
});
