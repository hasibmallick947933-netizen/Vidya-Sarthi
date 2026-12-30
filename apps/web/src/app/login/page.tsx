"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getDashboardPathForRole, loginIdentifierSchema } from "@vidya-sarthi/shared";
import { VsAlert, VsBadge, VsButton, VsCard, VsInput } from "@vidya-sarthi/ui/web";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";

const PORTAL_HINTS: Record<
  string,
  { badge: string; helper: string; placeholderHint: string }
> = {
  STUDENT: {
    badge: "Student & Parent Portal",
    helper: "Sign in with your approved Student ID (e.g., STD0001) or registered email.",
    placeholderHint: "Example: STD0001 or parent@example.com",
  },
  TEACHER: {
    badge: "Home Teacher Portal",
    helper: "Sign in with your Admin-provisioned Teacher ID (e.g., TCH0001) or registered email.",
    placeholderHint: "Example: TCH0001 or teacher@example.com",
  },
  ADMIN: {
    badge: "Super Admin Control",
    helper: "Sign in with your Super Admin ID (e.g., ADM0001) or administrator email.",
    placeholderHint: "Example: ADM0001 or admin email",
  },
};

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const portalParam = searchParams.get("portal")?.toUpperCase() ?? "";
  const portalHint = PORTAL_HINTS[portalParam];

  const { signInWithIdentifier, firebaseReady } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(undefined);

    const parsed = loginIdentifierSchema.safeParse({ identifier });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Enter a valid ID or email.");
      return;
    }
    setFieldError(undefined);

    if (!firebaseReady) {
      setSubmitError(
        "Firebase client configuration is missing in .env.local. Populate NEXT_PUBLIC_FIREBASE_* values to sign in."
      );
      return;
    }

    setSubmitting(true);
    try {
      const user = await signInWithIdentifier(identifier, password);
      if (user.mustChangePassword) {
        router.push("/change-password");
      } else {
        router.push(getDashboardPathForRole(user.role));
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell>
      <div className="vs-auth-shell">
        <VsCard>
          {portalHint ? (
            <div style={{ marginBottom: "0.75rem" }}>
              <VsBadge tone="accent">{portalHint.badge}</VsBadge>
            </div>
          ) : null}

          <h1 style={{ marginTop: 0 }}>Sign in to Vidya Sarthi</h1>
          <p style={{ color: "var(--vs-text-secondary)" }}>
            {portalHint ? (
              portalHint.helper
            ) : (
              <>
                Use your assigned Teacher ID (e.g., <code>TCH0001</code>), Student ID (e.g.,{" "}
                <code>STD0001</code>), or registered email address.
              </>
            )}
          </p>

          {submitError ? (
            <VsAlert tone="danger" title="Sign-in failed">
              {submitError}
            </VsAlert>
          ) : null}

          <form onSubmit={handleSubmit} noValidate>
            <VsInput
              label="User ID or Email"
              name="identifier"
              type="text"
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="next"
              hint={portalHint?.placeholderHint ?? "Example: TCH0001, STD0001, or name@example.com"}
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (fieldError) setFieldError(undefined);
              }}
              error={fieldError}
              required
            />

            <VsInput
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              enterKeyHint="done"
              allowPasswordToggle
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "1rem",
                flexWrap: "wrap",
              }}
            >
              <Link href="/forgot-password">Forgot password?</Link>
              <VsButton type="submit" variant="primary" isLoading={submitting}>
                Sign In
              </VsButton>
            </div>
          </form>
        </VsCard>
      </div>
    </AppShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginFormContent />
    </Suspense>
  );
}
