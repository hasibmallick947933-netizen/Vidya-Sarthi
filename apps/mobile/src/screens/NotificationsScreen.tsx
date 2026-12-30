import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { LIGHT_THEME, SPACING_TOKENS, TYPOGRAPHY_TOKENS } from "@vidya-sarthi/config";
import { NotificationDTO } from "@vidya-sarthi/shared";
import {
  VsNativeBadge,
  VsNativeButton,
  VsNativeCard,
  VsNativeEmptyState,
  VsNativeLoadingState,
} from "@vidya-sarthi/ui/native";
import { mobileApiRequest } from "../config/api";
import { getFirebaseMobileAuth } from "../config/firebase";

export function NotificationsScreen() {
  const [items, setItems] = useState<NotificationDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getFirebaseMobileAuth().currentUser?.getIdToken();
      if (!token) return;
      const res = await mobileApiRequest<{ items: NotificationDTO[]; unreadCount: number }>(
        "/notifications",
        { token }
      );
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function markAllRead() {
    const token = await getFirebaseMobileAuth().currentUser?.getIdToken();
    if (!token) return;
    await mobileApiRequest("/notifications/read-all", { method: "POST", token });
    await load();
  }

  if (loading) return <VsNativeLoadingState label="Loading notifications…" />;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Notifications ({unreadCount} unread)</Text>
        {unreadCount > 0 ? (
          <VsNativeButton label="Mark All Read" variant="accent" onPress={markAllRead} />
        ) : null}
      </View>

      {items.length === 0 ? (
        <VsNativeEmptyState
          title="No notifications"
          description="Updates about enrolments, attendance, and payments appear here."
        />
      ) : (
        items.map((n) => (
          <VsNativeCard key={n.id} variant={n.isRead ? "elevated" : "brand"}>
            <VsNativeBadge label={n.category} tone={n.isRead ? "brand" : "accent"} />
            <Text style={n.isRead ? styles.cardTitle : styles.brandTitle}>{n.title}</Text>
            <Text style={n.isRead ? styles.cardBody : styles.brandBody}>{n.body}</Text>
          </VsNativeCard>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: SPACING_TOKENS[5], gap: SPACING_TOKENS[4] },
  headerRow: { gap: SPACING_TOKENS[3] },
  title: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 22,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
  },
  cardTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 17,
    fontWeight: "700",
    color: LIGHT_THEME.textPrimary,
    marginTop: SPACING_TOKENS[2],
  },
  cardBody: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 14,
    color: LIGHT_THEME.textSecondary,
    marginTop: SPACING_TOKENS[1],
  },
  brandTitle: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.heading,
    fontSize: 17,
    fontWeight: "700",
    color: LIGHT_THEME.textOnBrand,
    marginTop: SPACING_TOKENS[2],
  },
  brandBody: {
    fontFamily: TYPOGRAPHY_TOKENS.fontFamily.body,
    fontSize: 14,
    color: LIGHT_THEME.textOnBrand,
    marginTop: SPACING_TOKENS[1],
  },
});
