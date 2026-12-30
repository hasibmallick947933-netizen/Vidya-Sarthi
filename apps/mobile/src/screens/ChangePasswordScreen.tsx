import React, { useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { LIGHT_THEME, SPACING_TOKENS, TYPOGRAPHY_TOKENS } from "@vidya-sarthi/config";
import { VsNativeButton, VsNativeCard, VsNativeInput } from "@vidya-sarthi/ui/native";
import { useMobileAuth } from "../context/AuthContext";

export function ChangePasswordScreen() {
  const { completeFirstLoginPasswordUpdate } = useMobileAuth();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  async function handleUpdate() {
    setError(undefined);
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await completeFirstLoginPasswordUpdate(newPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <VsNativeCard>
        <Text style={styles.title}>First-Login Security Check</Text>
        <Text style={styles.subtitle}>
          Please replace your initial password before entering your Vidya Sarthi workspace.
        </Text>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <VsNativeInput
          label="New Password"
          secureTextEntry
          allowPasswordToggle
          value={newPassword}
          onChangeText={setNewPassword}
          required
        />
        <VsNativeInput
          label="Confirm Password"
          secureTextEntry
          allowPasswordToggle
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          required
        />
        <VsNativeButton label="Update Password" loading={loading} onPress={handleUpdate} />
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
});
