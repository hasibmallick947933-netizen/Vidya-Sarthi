import React, { useEffect, useId, useRef } from "react";

export function VsCard({
  variant = "elevated",
  className = "",
  children,
}: {
  variant?: "elevated" | "brand";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`vs-card ${variant === "brand" ? "vs-card--brand" : ""} ${className}`.trim()}
    >
      {children}
    </section>
  );
}

export function VsBadge({
  tone = "brand",
  children,
}: {
  tone?: "brand" | "accent" | "success" | "warning" | "danger";
  children: React.ReactNode;
}) {
  const symbol =
    tone === "success" ? "✓" : tone === "warning" ? "•" : tone === "danger" ? "!" : "◆";
  return (
    <span className={`vs-badge vs-badge--${tone}`}>
      <span aria-hidden="true">{symbol}</span>
      <span>{children}</span>
    </span>
  );
}

export function VsAlert({
  tone = "danger",
  title,
  children,
}: {
  tone?: "danger" | "warning" | "success";
  title?: string;
  children: React.ReactNode;
}) {
  const symbol = tone === "success" ? "✓" : tone === "warning" ? "!" : "✕";
  return (
    <div
      className={`vs-alert vs-alert--${tone}`}
      role={tone === "danger" ? "alert" : "status"}
    >
      <span aria-hidden="true" style={{ fontWeight: 700 }}>
        {symbol}
      </span>
      <div>
        {title ? <strong style={{ display: "block", marginBottom: 4 }}>{title}</strong> : null}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function VsDialog({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="vs-dialog"
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = "";
        }
        onClose();
      }}
    >
      <h1 id={titleId} style={{ marginTop: 0, fontSize: "1.4rem" }}>
        {title}
      </h1>
      {children}
    </dialog>
  );
}

export function VsEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <VsCard>
      <div style={{ textAlign: "center", paddingBlock: "1.5rem" }}>
        <h2 style={{ marginTop: 0 }}>{title}</h2>
        <p style={{ color: "var(--vs-text-secondary)", maxWidth: "36ch", marginInline: "auto" }}>
          {description}
        </p>
        {action ? <div style={{ marginTop: "1rem" }}>{action}</div> : null}
      </div>
    </VsCard>
  );
}

export function VsLoadingState({ label = "Loading Vidya Sarthi…" }: { label?: string }) {
  return (
    <div style={{ paddingBlock: "2rem", textAlign: "center" }}>
      <progress aria-label={label} />
      <p style={{ color: "var(--vs-text-secondary)", marginTop: "0.75rem" }}>{label}</p>
    </div>
  );
}
