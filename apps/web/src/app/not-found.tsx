import Link from "next/link";
import { VsCard } from "@vidya-sarthi/ui/web";
import { AppShell } from "@/components/AppShell";

export default function NotFoundPage() {
  return (
    <AppShell>
      <div className="vs-auth-shell">
        <VsCard>
          <h1 style={{ marginTop: 0 }}>Page not found</h1>
          <p style={{ color: "var(--vs-text-secondary)" }}>
            The Vidya Sarthi page you requested could not be found.
          </p>
          <Link href="/" className="vs-btn vs-btn--primary">
            Return Home
          </Link>
        </VsCard>
      </div>
    </AppShell>
  );
}
