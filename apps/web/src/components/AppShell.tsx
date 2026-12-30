"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { getDashboardPathForRole } from "@vidya-sarthi/shared";
import { VsBadge, VsButton, VsNavbar } from "@vidya-sarthi/ui/web";
import { useAuth } from "@/lib/auth-context";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  const links = [
    { href: "/", label: "Home", active: pathname === "/" },
    { href: "/discover", label: "Find Teachers", active: pathname === "/discover" },
    ...(user
      ? [
          {
            href: getDashboardPathForRole(user.role),
            label: "Workspace",
            active: pathname.startsWith("/dashboard"),
          },
          {
            href: "/notifications",
            label: "Notifications",
            active: pathname === "/notifications",
          },
        ]
      : [{ href: "/login", label: "Sign In", active: pathname === "/login" }]),
  ];

  const rightAction = user ? (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
      <VsBadge tone="accent">
        {user.uniqueLoginId} · {user.role}
      </VsBadge>
      <VsButton
        variant="secondary"
        onClick={async () => {
          await logout();
          router.push("/login");
        }}
      >
        Sign Out
      </VsButton>
    </div>
  ) : undefined;

  return (
    <>
      <VsNavbar
        brandName="Vidya Sarthi"
        brandHref="/"
        brandLogoSrc="/images/vidya-sarthi-logo.jpg"
        links={links}
        rightAction={rightAction}
      />
      <main id="main-content" tabIndex={-1} className="vs-main">
        {children}
      </main>
    </>
  );
}
