"use client";

import React, { useCallback, useEffect, useState } from "react";
import { NotificationDTO } from "@vidya-sarthi/shared";
import {
  VsAlert,
  VsBadge,
  VsButton,
  VsCard,
  VsEmptyState,
  VsLoadingState,
} from "@vidya-sarthi/ui/web";
import { AppShell } from "@/components/AppShell";
import { RoleGuard } from "@/components/RoleGuard";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function NotificationsPage() {
  const { user, getIdToken } = useAuth();
  const [items, setItems] = useState<NotificationDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();

  const loadNotifications = useCallback(async () => {
    const token = await getIdToken();
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ items: NotificationDTO[]; unreadCount: number }>(
        "/notifications",
        { token }
      );
      setItems(res.items);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    if (user) loadNotifications();
  }, [user, loadNotifications]);

  async function markRead(id: string) {
    const token = await getIdToken();
    if (!token) return;
    await apiRequest(`/notifications/${id}/read`, { method: "PATCH", token });
    await loadNotifications();
  }

  async function markAllRead() {
    const token = await getIdToken();
    if (!token) return;
    await apiRequest("/notifications/read-all", { method: "POST", token });
    await loadNotifications();
  }

  return (
    <AppShell>
      <RoleGuard allowedRoles={["ADMIN", "TEACHER", "STUDENT", "PARENT"]}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "1rem",
            marginBottom: "1.5rem",
          }}
        >
          <div>
            <h1 style={{ margin: 0 }}>Notification Centre</h1>
            <p style={{ color: "var(--vs-text-secondary)", margin: "0.25rem 0 0" }}>
              Unread notifications: <strong>{unreadCount}</strong>
            </p>
          </div>
          {unreadCount > 0 ? (
            <VsButton variant="accent" onClick={markAllRead}>
              Mark All as Read
            </VsButton>
          ) : null}
        </div>

        {error ? (
          <VsAlert tone="danger" title="Error">
            {error}
          </VsAlert>
        ) : null}

        {loading ? (
          <VsLoadingState label="Loading notifications…" />
        ) : items.length === 0 ? (
          <VsEmptyState
            title="You are all caught up"
            description="Notifications about enrolments, attendance, fees, and support updates appear here."
          />
        ) : (
          <div style={{ display: "grid", gap: "0.9rem" }}>
            {items.map((n) => (
              <VsCard key={n.id} variant={n.isRead ? "elevated" : "brand"}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "0.5rem",
                  }}
                >
                  <VsBadge tone={n.isRead ? "brand" : "accent"}>{n.category}</VsBadge>
                  <span style={{ fontSize: "0.85rem", opacity: 0.85 }}>
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <h2
                  style={{
                    marginBlock: "0.6rem 0.25rem",
                    fontSize: "1.15rem",
                    color: n.isRead ? "var(--vs-text-primary)" : "var(--vs-text-on-brand)",
                  }}
                >
                  {n.title}
                </h2>
                <p
                  style={{
                    margin: "0 0 0.75rem",
                    color: n.isRead ? "var(--vs-text-secondary)" : "var(--vs-text-on-brand)",
                  }}
                >
                  {n.body}
                </p>
                {!n.isRead ? (
                  <VsButton variant="accent" onClick={() => markRead(n.id)}>
                    Mark Read
                  </VsButton>
                ) : null}
              </VsCard>
            ))}
          </div>
        )}
      </RoleGuard>
    </AppShell>
  );
}
