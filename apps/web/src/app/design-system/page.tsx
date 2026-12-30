"use client";

import React, { useState } from "react";
import { BRAND_PALETTE, TYPOGRAPHY_TOKENS } from "@vidya-sarthi/config";
import {
  VsAlert,
  VsBadge,
  VsButton,
  VsCard,
  VsDialog,
  VsInput,
  VsTable,
} from "@vidya-sarthi/ui/web";
import { AppShell } from "@/components/AppShell";

const SAMPLE_MATRIX = [
  { role: "ADMIN", idPrefix: "ADM0001", createTeachers: "Yes", approveEnrollment: "Yes", sessions: "Audit & View" },
  { role: "TEACHER", idPrefix: "TCH0001", createTeachers: "No", approveEnrollment: "Submit Only", sessions: "Start & End" },
  { role: "STUDENT / PARENT", idPrefix: "STD0001", createTeachers: "No", approveEnrollment: "View Own", sessions: "View History" },
];

export default function DesignSystemPage() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sampleInput, setSampleInput] = useState("TCH0001");

  return (
    <AppShell>
      <h1 style={{ marginTop: 0 }}>Vidya Sarthi Design System</h1>
      <p style={{ color: "var(--vs-text-secondary)", maxWidth: "64ch" }}>
        Centralized design tokens from <code>@vidya-sarthi/config</code>: Cobalt Primary (
        <code>{BRAND_PALETTE.cobalt.primary}</code>), Surface Base (
        <code>{BRAND_PALETTE.surface.base}</code>), Cobalt Tint (
        <code>{BRAND_PALETTE.cobalt.tint}</code>), <strong>{TYPOGRAPHY_TOKENS.fontFamily.display}</strong>{" "}
        headlines, and <strong>{TYPOGRAPHY_TOKENS.fontFamily.body}</strong> body &amp; controls.
      </p>

      <h2>Brand Colour Tokens</h2>
      <div className="vs-swatch-grid" style={{ marginBottom: "2rem" }}>
        <div
          className="vs-swatch"
          style={{
            background: BRAND_PALETTE.cobalt.primary,
            color: BRAND_PALETTE.cobalt.onPrimary,
          }}
        >
          <VsBadge tone="accent">PRIMARY</VsBadge>
          <div>
            <strong style={{ fontSize: "1.25rem", display: "block" }}>Cobalt Primary</strong>
            <code>{BRAND_PALETTE.cobalt.primary}</code>
          </div>
        </div>

        <div
          className="vs-swatch"
          style={{
            background: BRAND_PALETTE.cobalt.tint,
            color: BRAND_PALETTE.cobalt.onTint,
          }}
        >
          <VsBadge tone="brand">TINT</VsBadge>
          <div>
            <strong style={{ fontSize: "1.25rem", display: "block" }}>Cobalt Tint</strong>
            <code>{BRAND_PALETTE.cobalt.tint}</code>
          </div>
        </div>

        <div
          className="vs-swatch"
          style={{
            background: BRAND_PALETTE.honey.tint,
            color: BRAND_PALETTE.honey.onTint,
          }}
        >
          <VsBadge tone="warning">HIGHLIGHT</VsBadge>
          <div>
            <strong style={{ fontSize: "1.25rem", display: "block" }}>Honey Tint</strong>
            <code>{BRAND_PALETTE.honey.tint}</code>
          </div>
        </div>

        <div
          className="vs-swatch"
          style={{
            background: BRAND_PALETTE.berry.tint,
            color: BRAND_PALETTE.berry.onTint,
          }}
        >
          <VsBadge tone="danger">ALERT</VsBadge>
          <div>
            <strong style={{ fontSize: "1.25rem", display: "block" }}>Berry Tint</strong>
            <code>{BRAND_PALETTE.berry.tint}</code>
          </div>
        </div>
      </div>

      <div className="vs-grid" style={{ marginBottom: "2rem" }}>
        <VsCard>
          <h2 style={{ marginTop: 0 }}>Typography &amp; Badges</h2>
          <p className="font-headline" style={{ fontSize: "1.5rem", fontWeight: 600, marginBlock: "0.25rem" }}>
            Fraunces Display Heading
          </p>
          <p style={{ color: "var(--vs-text-secondary)" }}>
            Inter body typography with tabular numerals for attendance, fees, and unique IDs.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <VsBadge tone="brand">Verified Teacher</VsBadge>
            <VsBadge tone="accent">Upcoming</VsBadge>
            <VsBadge tone="success">2/2 Photos</VsBadge>
            <VsBadge tone="warning">Pending</VsBadge>
            <VsBadge tone="danger">1/2 Photos</VsBadge>
          </div>
        </VsCard>

        <VsCard>
          <h2 style={{ marginTop: 0 }}>Pill Buttons &amp; Native Dialog</h2>
          <VsInput
            label="Sample Teacher ID"
            hint="Accessible label, hint, and pill action triggers."
            value={sampleInput}
            onChange={(e) => setSampleInput(e.target.value)}
          />
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem" }}>
            <VsButton variant="primary" onClick={() => setDialogOpen(true)}>
              Open Modal Dialog
            </VsButton>
            <VsButton variant="secondary">Secondary</VsButton>
          </div>
        </VsCard>
      </div>

      <VsAlert tone="success" title="Accessible by default">
        All modals use the native <code>&lt;dialog&gt;</code> top layer, tables adapt via{" "}
        <code>@container</code> queries, and buttons meet 44px+ hit-target guidelines.
      </VsAlert>

      <div style={{ marginTop: "1.5rem" }}>
        <VsTable
          caption="Role Capability Summary"
          getRowKey={(r) => r.role}
          rows={SAMPLE_MATRIX}
          columns={[
            { key: "role", header: "Role", isRowHeader: true, render: (r) => r.role },
            { key: "idPrefix", header: "Login Prefix", render: (r) => r.idPrefix },
            { key: "createTeachers", header: "Create Teachers", render: (r) => r.createTeachers },
            { key: "approveEnrollment", header: "Enrolment", render: (r) => r.approveEnrollment },
            { key: "sessions", header: "Attendance", render: (r) => r.sessions },
          ]}
        />
      </div>

      <VsDialog
        open={dialogOpen}
        title="Token-Driven Native Dialog"
        onClose={() => setDialogOpen(false)}
      >
        <p>
          Rendered in the browser top layer via <code>HTMLDialogElement.showModal()</code> using
          centralized Stitch design tokens.
        </p>
        <VsButton variant="primary" onClick={() => setDialogOpen(false)}>
          Close Dialog
        </VsButton>
      </VsDialog>
    </AppShell>
  );
}
