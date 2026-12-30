import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { LIGHT_THEME, SPACING_TOKENS, TYPOGRAPHY_TOKENS } from "@vidya-sarthi/config";
import { loginIdentifierSchema } from "@vidya-sarthi/shared";
import { VsNativeBadge, VsNativeButton, VsNativeCard, VsNativeInput } from "@vidya-sarthi/ui/native";
import { useMobileAuth } from "../context/AuthContext";
import { RootStackParamList } from "../navigation/RootNavigator";

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

const MOBILE_PORTAL_HINTS: Record<string, { badge: string; helper: string }> = {
  STUDENT: {
    badge: "Student & Parent Portal",
    helper: "Enter your approved Student ID (STD0001) or registered email.",
  },
  TEACHER: {
    badge: "Home Teacher Portal",
    helper: "Enter your Admin-issued Teacher ID (TCH0001) or registered email.",
  },
  ADMIN: {
    badge: "Super Admin Control",
    helper: "Enter your Super Admin ID (ADM0001) or administrator email.",
  },
};

export function LoginScreen({ navigation, route }: Props) {
  const portalHint = route.params?.portal
    ? MOBILE_PORTAL_HINTS[route.params.portal]
    : undefined;
  const { signInWithIdentifier, firebaseReady } = useMobileAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [idError, setIdError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  async function handleSignIn() {
    setSubmitError(undefined);
    const parsed = loginIdentifierSchema.safeParse({ identifier });
    if (!parsed.success) {
      setIdError(parsed.error.issues[0]?.message ?? "Enter a valid ID or email.");
      return;
    }
    setIdError(undefined);

    if (!firebaseReady) {
      setSubmitError(
        "Firebase EXPO_PUBLIC_FIREBASE_* values are not configured yet in apps/mobile/.env."
      );
      return;
    }

    setLoading(true);
    try {
      await signInWithIdentifier(identifier, password);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <VsNativeCard>
        {portalHint ? (
          <View style={{ marginBottom: SPACING_TOKENS[2], alignSelf: "flex-start" }}>
            <VsNativeBadge label={portalHint.badge} tone="accent" />
          </View>
        ) : null}
        <Text style={styles.title}>Welcome Back</Text>
        <Text style={styles.subtitle}>
          {portalHint?.helper ??
            "Enter your Teacher ID (TCH0001), Student ID (STD0001), or email."}
        </Text>

        {submitError ? <Text style={styles.errorBanner}>{submitError}</Text> : null}

        <VsNativeInput
          label="User ID or Email"
          hint="Example: TCH0001, STD0001, or email"
          autoCapitalize="none"
          autoCorrect={false}
          value={identifier}
          onChangeText={(val) => {
            setIdentifier(val);
            if (idError) setIdError(undefined);
          }}
          error={idError}
          required
        />

        <VsNativeInput
          label="Password"
          secureTextEntry
          allowPasswordToggle
          value={password}
          onChangeText={setPassword}
          required
        />

        <View style={styles.actions}>
          <VsNativeButton label="Sign In" loading={loading} onPress={handleSignIn} />
          <VsNativeButton
            label="Forgot Password?"
            variant="ghost"
            onPress={() => navigation.navigate("ForgotPassword")}
          />
        </View>
      </VsNativeCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: SPACING_TOKENS[5],
    justifyContent: "center",
  },
  title: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 26,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
    marginBottom: SPACING_TOKENS[2],
  },
  subtitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 14,
    color: LIGHT_THEME.textSecondary,
    marginBottom: SPACING_TOKENS[4],
  },
  errorBanner: {
    backgroundColor: LIGHT_THEME.statusDangerBg,
    color: LIGHT_THEME.statusDangerText,
    borderColor: LIGHT_THEME.statusDangerBorder,
    borderWidth: 1,
    padding: SPACING_TOKENS[3],
    marginBottom: SPACING_TOKENS[4],
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontWeight: "600",
  },
  actions: {
    gap: SPACING_TOKENS[3],
    marginTop: SPACING_TOKENS[2],
  },
});
