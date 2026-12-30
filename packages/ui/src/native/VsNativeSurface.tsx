import React from "react";
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";
import {
  LIGHT_THEME,
  RADIUS_TOKENS,
  SPACING_TOKENS,
  TYPOGRAPHY_TOKENS,
} from "@vidya-sarthi/config";
import { VsNativeButton } from "./VsNativeButton";

export function VsNativeCard({
  variant = "elevated",
  style,
  children,
}: {
  variant?: "elevated" | "brand";
  style?: ViewStyle;
  children?: React.ComponentProps<typeof View>["children"];
}) {
  return (
    <View
      style={[
        styles.card,
        variant === "brand" ? styles.brandCard : styles.elevatedCard,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function VsNativeBadge({
  label,
  tone = "brand",
}: {
  label: string;
  tone?: "brand" | "accent" | "success" | "warning" | "danger";
}) {
  const bg =
    tone === "brand"
      ? LIGHT_THEME.surfaceBrand
      : tone === "accent"
        ? LIGHT_THEME.surfaceAccent
        : tone === "warning"
          ? LIGHT_THEME.statusWarningBg
          : tone === "danger"
            ? LIGHT_THEME.statusDangerBg
            : LIGHT_THEME.statusSuccessBg;

  const fg =
    tone === "brand"
      ? LIGHT_THEME.textOnBrand
      : tone === "accent"
        ? LIGHT_THEME.textOnAccent
        : LIGHT_THEME.textPrimary;

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function VsNativeDialog({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children?: React.ComponentProps<typeof View>["children"];
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.dialogCard}>
          <Text style={styles.dialogTitle}>{title}</Text>
          {children}
          <View style={{ marginTop: SPACING_TOKENS[4] }}>
            <VsNativeButton label="Close" variant="secondary" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function VsNativeLoadingState({ label = "Loading Vidya Sarthi…" }: { label?: string }) {
  return (
    <View style={styles.centered}>
      <ActivityIndicator size="large" color={LIGHT_THEME.surfaceBrand} />
      <Text style={styles.mutedText}>{label}</Text>
    </View>
  );
}

export function VsNativeEmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <VsNativeCard>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.mutedText}>{description}</Text>
    </VsNativeCard>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS_TOKENS.lg,
    padding: SPACING_TOKENS[4],
    borderWidth: 1,
  },
  elevatedCard: {
    backgroundColor: LIGHT_THEME.surfaceElevated,
    borderColor: LIGHT_THEME.borderSubtle,
  },
  brandCard: {
    backgroundColor: LIGHT_THEME.surfaceBrand,
    borderColor: LIGHT_THEME.surfaceBrandStrong,
  },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: SPACING_TOKENS[3],
    paddingVertical: SPACING_TOKENS[1],
    borderRadius: RADIUS_TOKENS.pill,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(40, 0, 5, 0.58)",
    justifyContent: "center",
    padding: SPACING_TOKENS[5],
  },
  dialogCard: {
    backgroundColor: LIGHT_THEME.surfaceElevated,
    borderRadius: RADIUS_TOKENS.lg,
    padding: SPACING_TOKENS[5],
    borderWidth: 2,
    borderColor: LIGHT_THEME.borderStrong,
  },
  dialogTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 20,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
    marginBottom: SPACING_TOKENS[3],
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: SPACING_TOKENS[6],
    gap: SPACING_TOKENS[3],
  },
  emptyTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 18,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
    marginBottom: SPACING_TOKENS[2],
  },
  mutedText: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 14,
    color: LIGHT_THEME.textSecondary,
  },
});
