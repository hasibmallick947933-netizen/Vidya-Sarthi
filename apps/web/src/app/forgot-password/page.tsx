"use client";

import React, { useState } from "react";
import Link from "next/link";
import { loginIdentifierSchema } from "@vidya-sarthi/shared";
import { VsAlert, VsButton, VsCard, VsInput } from "@vidya-sarthi/ui/web";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";

export default function ForgotPasswordPage() {
  const { requestPasswordReset, firebaseReady } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [successEmail, setSuccessEmail] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    setSuccessEmail(undefined);

    const parsed = loginIdentifierSchema.safeParse({ identifier });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid ID or email.");
      return;
    }

    if (!firebaseReady) {
      setError("Firebase client credentials are not configured yet.");
      return;
    }

    setLoading(true);
    try {
      const email = await requestPasswordReset(identifier);
      setSuccessEmail(email);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process password reset.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell>
      <div className="vs-auth-shell">
        <VsCard>
          <h1 style={{ marginTop: 0 }}>Password Recovery</h1>
          <p style={{ color: "var(--vs-text-secondary)" }}>
            Enter your Teacher ID, Student ID, or email address. We will send a recovery link to
            your registered email.
          </p>

          {error ? (
            <VsAlert tone="danger" title="Recovery request failed">
              {error}
            </VsAlert>
          ) : null}

          {successEmail ? (
            <VsAlert tone="success" title="Reset email sent">
              A password reset link was dispatched to <strong>{successEmail}</strong>.
            </VsAlert>
          ) : null}

          <form onSubmit={handleSubmit} noValidate>
            <VsInput
              label="User ID or Email"
              name="identifier"
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Link href="/login">Back to Sign In</Link>
              <VsButton type="submit" isLoading={loading}>
                Send Reset Link
              </VsButton>
            </div>
          </form>
        </VsCard>
      </div>
    </AppShell>
  );
}
