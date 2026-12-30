"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { getDashboardPathForRole } from "@vidya-sarthi/shared";
import { VsAlert, VsButton, VsCard, VsInput } from "@vidya-sarthi/ui/web";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";

export default function ChangePasswordPage() {
  const router = useRouter();
  const { user, completeFirstLoginPasswordUpdate } = useAuth();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
      router.push(user ? getDashboardPathForRole(user.role) : "/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell>
      <div className="vs-auth-shell">
        <VsCard>
          <h1 style={{ marginTop: 0 }}>Set Your New Password</h1>
          <p style={{ color: "var(--vs-text-secondary)" }}>
            For account security, you must replace your initial administrator-issued password
            before accessing your workspace.
          </p>

          {error ? (
            <VsAlert tone="danger" title="Unable to update password">
              {error}
            </VsAlert>
          ) : null}

          <form onSubmit={handleSubmit} noValidate>
            <VsInput
              label="New Password"
              type="password"
              autoComplete="new-password"
              allowPasswordToggle
              hint="Minimum 6 characters."
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <VsInput
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              allowPasswordToggle
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <VsButton type="submit" isLoading={loading}>
              Update Password & Continue
            </VsButton>
          </form>
        </VsCard>
      </div>
    </AppShell>
  );
}
