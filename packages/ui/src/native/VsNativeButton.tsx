import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  ViewStyle,
} from "react-native";
import {
  LIGHT_THEME,
  RADIUS_TOKENS,
  SPACING_TOKENS,
  TYPOGRAPHY_TOKENS,
} from "@vidya-sarthi/config";

export interface VsNativeButtonProps {
  label: string;
  onPress: () => void;
  variant?: "primary" | "accent" | "secondary" | "ghost";
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}

export function VsNativeButton({
  label,
  onPress,
  variant = "primary",
  disabled = false,
  loading = false,
  style,
}: VsNativeButtonProps) {
  const isDisabled = disabled || loading;

  const containerStyle = [
    styles.base,
    variant === "primary" && styles.primary,
    variant === "accent" && styles.accent,
    variant === "secondary" && styles.secondary,
    variant === "ghost" && styles.ghost,
    isDisabled && styles.disabled,
    style,
  ];

  const textColor =
    variant === "primary"
      ? LIGHT_THEME.textOnBrand
      : variant === "accent"
        ? LIGHT_THEME.textOnAccent
        : LIGHT_THEME.textPrimary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        ...containerStyle,
        pressed && !isDisabled ? styles.pressed : undefined,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <Text style={[styles.text, { color: textColor }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 46,
    paddingHorizontal: SPACING_TOKENS[5],
    paddingVertical: SPACING_TOKENS[3],
    borderRadius: RADIUS_TOKENS.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  primary: {
    backgroundColor: LIGHT_THEME.surfaceBrand,
    borderColor: LIGHT_THEME.surfaceBrand,
  },
  accent: {
    backgroundColor: LIGHT_THEME.surfaceAccent,
    borderColor: "transparent",
  },
  secondary: {
    backgroundColor: LIGHT_THEME.surfaceAccent,
    borderColor: "transparent",
  },
  ghost: {
    backgroundColor: "transparent",
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.88,
  },
  text: {
    fontSize: TYPOGRAPHY_TOKENS.scale.body.fontSize,
    fontWeight: "600",
  },
});
