import React, { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import {
  LIGHT_THEME,
  RADIUS_TOKENS,
  SPACING_TOKENS,
  TYPOGRAPHY_TOKENS,
} from "@vidya-sarthi/config";

export interface VsNativeInputProps extends TextInputProps {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  allowPasswordToggle?: boolean;
}

export function VsNativeInput({
  label,
  hint,
  error,
  required,
  secureTextEntry,
  allowPasswordToggle = false,
  style,
  ...props
}: VsNativeInputProps) {
  const [revealed, setRevealed] = useState(false);
  const effectiveSecure = Boolean(secureTextEntry) && !(allowPasswordToggle && revealed);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required ? " *" : ""}
      </Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}

      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={LIGHT_THEME.textSecondary}
          secureTextEntry={effectiveSecure}
          style={[styles.input, error ? styles.inputError : undefined, style]}
          {...props}
        />

        {secureTextEntry && allowPasswordToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? "Hide password" : "Show password"}
            onPress={() => setRevealed((prev) => !prev)}
            style={styles.toggleBtn}
          >
            <Text style={styles.toggleText}>{revealed ? "Hide" : "Show"}</Text>
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          ! {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    marginBottom: SPACING_TOKENS[4],
  },
  label: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 15,
    fontWeight: "600",
    color: LIGHT_THEME.textPrimary,
    marginBottom: SPACING_TOKENS[1],
  },
  hint: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 13,
    color: LIGHT_THEME.textSecondary,
    marginBottom: SPACING_TOKENS[1],
  },
  inputRow: {
    position: "relative",
    justifyContent: "center",
  },
  input: {
    minHeight: 48,
    paddingHorizontal: SPACING_TOKENS[3],
    paddingVertical: SPACING_TOKENS[3],
    borderRadius: RADIUS_TOKENS.md,
    borderWidth: 2,
    borderColor: LIGHT_THEME.borderSubtle,
    backgroundColor: LIGHT_THEME.surfaceElevated,
    color: LIGHT_THEME.textPrimary,
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 16,
  },
  inputError: {
    borderColor: LIGHT_THEME.statusDangerBorder,
    backgroundColor: LIGHT_THEME.statusDangerBg,
  },
  toggleBtn: {
    position: "absolute",
    right: 6,
    minHeight: 36,
    paddingHorizontal: 10,
    justifyContent: "center",
    borderRadius: RADIUS_TOKENS.sm,
    backgroundColor: LIGHT_THEME.surfaceMuted,
  },
  toggleText: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 12,
    fontWeight: "600",
    color: LIGHT_THEME.textPrimary,
  },
  error: {
    marginTop: SPACING_TOKENS[1],
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 13,
    fontWeight: "600",
    color: LIGHT_THEME.statusDangerText,
  },
});
