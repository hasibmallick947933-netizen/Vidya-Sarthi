"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getDashboardPathForRole, UserRole } from "@vidya-sarthi/shared";
import { VsAlert, VsCard, VsLoadingState } from "@vidya-sarthi/ui/web";
import { useAuth } from "@/lib/auth-context";

export function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.mustChangePassword) {
      router.replace("/change-password");
    }
  }, [user, loading, router]);

  if (loading) {
    return <VsLoadingState label="Verifying session and permissions…" />;
  }

  if (!user) {
    return (
      <VsCard>
        <VsAlert tone="warning" title="Sign in required">
          Redirecting to <Link href="/login">Sign In</Link>…
        </VsAlert>
      </VsCard>
    );
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <VsCard>
        <VsAlert tone="danger" title="Access Denied (403)">
          Your account role (<strong>{user.role}</strong>) does not have permission to view this
          workspace.{" "}
          <Link href={getDashboardPathForRole(user.role)}>Go to your workspace</Link>.
        </VsAlert>
      </VsCard>
    );
  }

  return <>{children}</>;
}
