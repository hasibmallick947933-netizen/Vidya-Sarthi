"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getDashboardPathForRole } from "@vidya-sarthi/shared";
import { VsLoadingState } from "@vidya-sarthi/ui/web";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth-context";

export default function DashboardRedirectPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
    } else if (user.mustChangePassword) {
      router.replace("/change-password");
    } else {
      router.replace(getDashboardPathForRole(user.role));
    }
  }, [user, loading, router]);

  return (
    <AppShell>
      <VsLoadingState label="Routing to your role workspace…" />
    </AppShell>
  );
}
