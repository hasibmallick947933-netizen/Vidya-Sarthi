"use client";

import React, { useEffect, useState } from "react";

const SPLASH_SESSION_KEY = "vs_splash_shown_v1";

export function SplashGate() {
  const [phase, setPhase] = useState<"idle" | "visible" | "fading" | "done">("idle");

  useEffect(() => {
    try {
      if (typeof window !== "undefined" && window.sessionStorage.getItem(SPLASH_SESSION_KEY)) {
        setPhase("done");
        return;
      }
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // Ignore storage access errors in private browsing
    }

    setPhase("visible");
    const fadeTimer = window.setTimeout(() => setPhase("fading"), 1650);
    const doneTimer = window.setTimeout(() => setPhase("done"), 2050);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === "idle" || phase === "done") {
    return null;
  }

  return (
    <div
      className={`vs-splash-overlay ${phase === "fading" ? "is-fading" : ""}`}
      role="status"
      aria-label="Opening Vidya Sarthi"
      onClick={() => setPhase("done")}
    >
      <img
        src="/images/vidya-sarthi-splash.png"
        alt="Vidya Sarthi — Home Tuition Platform"
        className="vs-splash-logo"
      />
    </div>
  );
}
