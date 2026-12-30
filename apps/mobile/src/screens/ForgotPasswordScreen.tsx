import React, { useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { LIGHT_THEME, SPACING_TOKENS, TYPOGRAPHY_TOKENS } from "@vidya-sarthi/config";
import { loginIdentifierSchema } from "@vidya-sarthi/shared";
import { VsNativeButton, VsNativeCard, VsNativeInput } from "@vidya-sarthi/ui/native";
import { useMobileAuth } from "../context/AuthContext";

export function ForgotPasswordScreen() {
  const { requestPasswordReset, firebaseReady } = useMobileAuth();
  const [identifier, setIdentifier] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  async function handleReset() {
    setError(undefined);
    setStatusMessage(undefined);

    const parsed = loginIdentifierSchema.safeParse({ identifier });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid ID or email.");
      return;
    }

    if (!firebaseReady) {
      setError("Firebase mobile configuration is missing.");
      return;
    }

    setLoading(true);
    try {
      const email = await requestPasswordReset(identifier);
      setStatusMessage(`Password reset instructions sent to ${email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send password reset.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <VsNativeCard>
        <Text style={styles.title}>Recover Password</Text>
        <Text style={styles.subtitle}>
          Enter your Teacher ID, Student ID, or email to receive a Firebase reset link.
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {statusMessage ? <Text style={styles.success}>{statusMessage}</Text> : null}

        <VsNativeInput
          label="User ID or Email"
          autoCapitalize="none"
          autoCorrect={false}
          value={identifier}
          onChangeText={setIdentifier}
          required
        />
        <VsNativeButton label="Send Reset Email" loading={loading} onPress={handleReset} />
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
    fontSize: 24,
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
  error: {
    color: LIGHT_THEME.statusDangerText,
    marginBottom: SPACING_TOKENS[3],
    fontWeight: "600",
  },
  success: {
    color: LIGHT_THEME.statusSuccessText,
    marginBottom: SPACING_TOKENS[3],
    fontWeight: "600",
  },
});
