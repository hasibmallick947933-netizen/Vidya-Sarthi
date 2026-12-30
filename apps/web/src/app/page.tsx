"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { APP_CONFIG } from "@vidya-sarthi/config";
import { getDashboardPathForRole } from "@vidya-sarthi/shared";
import { VsButton, VsDialog } from "@vidya-sarthi/ui/web";
import { useAuth } from "@/lib/auth-context";

type PortalChoice = "STUDENT" | "TEACHER" | "ADMIN";

const HERO_STUDY_DESK_URL = "/images/welcome-hero.webp";

const ROLE_OPTIONS: Array<{
  id: PortalChoice;
  title: string;
  ctaLabel: string;
  icon: string;
  iconBoxClass: string;
  description: string;
}> = [
  {
    id: "STUDENT",
    title: "Student & Parent",
    ctaLabel: "Continue as Student",
    icon: "school",
    iconBoxClass: "vs-role-icon-box--student",
    description:
      "Discover nearby teachers for Classes 1–12, view profiles, and track attendance.",
  },
  {
    id: "TEACHER",
    title: "Home Teacher",
    ctaLabel: "Continue as Teacher",
    icon: "co_present",
    iconBoxClass: "vs-role-icon-box--teacher",
    description:
      "Start home sessions, verify presence with photos, and manage your students.",
  },
  {
    id: "ADMIN",
    title: "Super Admin",
    ctaLabel: "Continue as Super Admin",
    icon: "admin_panel_settings",
    iconBoxClass: "vs-role-icon-box--admin",
    description:
      "Approve student enrolments, onboard teachers, and monitor live sessions.",
  },
];

export default function HomePage() {
  const router = useRouter();
  const { user } = useAuth();
  const [selectedRole, setSelectedRole] = useState<PortalChoice>("STUDENT");
  const [teacherInfoOpen, setTeacherInfoOpen] = useState(false);

  const selectedOption =
    ROLE_OPTIONS.find((item) => item.id === selectedRole) ?? ROLE_OPTIONS[0]!;

  function handleContinue() {
    if (user) {
      const targetPortal = user.role === "PARENT" ? "STUDENT" : user.role;
      if (targetPortal === selectedRole) {
        router.push(getDashboardPathForRole(user.role));
        return;
      }
    }
    router.push(`/login?portal=${selectedRole}`);
  }

  return (
    <div className="vs-welcome-shell">
      <main style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
        {/* Brand Header & Editorial Hero */}
        <header style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <div className="vs-welcome-topbar">
            <div className="vs-welcome-brand">
              <span className="vs-welcome-logo">
                <img src="/images/vidya-sarthi-logo.jpg" alt="Vidya Sarthi logo" />
              </span>
              <span
                className="font-headline"
                style={{ fontSize: "1.25rem", color: "var(--vs-surface-brand)" }}
              >
                {APP_CONFIG.appName}
              </span>
            </div>
            <span className="vs-pill-badge vs-pill-badge--berry">Offline Home Tuition</span>
          </div>

          <div className="vs-welcome-hero-panel">
            <img
              src={HERO_STUDY_DESK_URL}
              alt="Home tutor guiding a student with textbooks and a laptop"
              style={{
                width: "100%",
                height: "196px",
                objectFit: "cover",
                objectPosition: "center",
                display: "block",
              }}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
            <h1
              className="font-headline"
              style={{
                margin: 0,
                fontSize: "1.875rem",
                lineHeight: "2.25rem",
                letterSpacing: "-0.25px",
                color: "var(--vs-surface-brand)",
              }}
            >
              Trusted home tuition, verified in person.
            </h1>
            <p
              style={{
                margin: 0,
                fontSize: "0.875rem",
                lineHeight: "1.25rem",
                color: "var(--vs-text-secondary)",
              }}
            >
              Choose your portal to discover nearby teachers, manage classes 1–12, or oversee live
              home sessions.
            </p>
          </div>
        </header>

        {/* Role Selection Cards */}
        <fieldset className="vs-role-fieldset">
          <legend className="vs-visually-hidden">Select your role</legend>

          {ROLE_OPTIONS.map((option) => {
            const checked = selectedRole === option.id;
            return (
              <label key={option.id} className="vs-role-choice-card">
                <input
                  type="radio"
                  name="portal-role"
                  value={option.id}
                  checked={checked}
                  onChange={() => setSelectedRole(option.id)}
                  className="vs-visually-hidden"
                />

                <span className={`vs-role-icon-box ${option.iconBoxClass}`} aria-hidden="true">
                  <span className="material-symbols-outlined">{option.icon}</span>
                </span>

                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.5rem",
                    }}
                  >
                    <span
                      className="font-title"
                      style={{
                        fontSize: "1rem",
                        color: checked ? "var(--vs-surface-brand)" : "var(--vs-text-primary)",
                      }}
                    >
                      {option.title}
                    </span>
                    {checked ? (
                      <span
                        className="material-symbols-outlined is-filled"
                        style={{ color: "var(--vs-surface-brand)" }}
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                    ) : null}
                  </div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.75rem",
                      lineHeight: "1rem",
                      color: "var(--vs-text-secondary)",
                    }}
                  >
                    {option.description}
                  </p>
                </div>
              </label>
            );
          })}
        </fieldset>

        {/* Actions */}
        <footer className="vs-welcome-cta-stack">
          <VsButton variant="primary" onClick={handleContinue}>
            <span>{selectedOption.ctaLabel}</span>
            <span className="material-symbols-outlined" style={{ fontSize: "16px" }} aria-hidden="true">
              arrow_forward
            </span>
          </VsButton>

          <VsButton variant="secondary" onClick={() => setTeacherInfoOpen(true)}>
            Apply as a Home Teacher
          </VsButton>
        </footer>
      </main>

      <VsDialog
        open={teacherInfoOpen}
        title="Admin-Verified Educator Onboarding"
        onClose={() => setTeacherInfoOpen(false)}
      >
        <div>
          <p>
            To protect students and parents, <strong>Home Teacher accounts are created directly by Super Admin</strong> after identity, qualification, and locality verification.
          </p>
          <p>
            Already received your <code>TCH</code> educator ID? Sign in now, or explore verified
            educators near you.
          </p>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
            <Link href="/discover" className="vs-btn vs-btn--secondary">
              Browse Tutors
            </Link>
            <VsButton
              variant="primary"
              onClick={() => {
                setTeacherInfoOpen(false);
                router.push("/login?portal=TEACHER");
              }}
            >
              Sign In with TCH ID
            </VsButton>
          </div>
        </div>
      </VsDialog>
    </div>
  );
}
