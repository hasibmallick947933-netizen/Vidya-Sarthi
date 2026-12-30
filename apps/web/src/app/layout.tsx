import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import { APP_CONFIG, DEFAULT_LIGHT_CSS_VARS } from "@vidya-sarthi/config";
import { AuthProvider } from "@/lib/auth-context";
import { SplashGate } from "@/components/SplashGate";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--vs-font-fraunces",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--vs-font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${APP_CONFIG.appName} — ${APP_CONFIG.tagline}`,
  description:
    "Cross-platform home tuition management, teacher discovery, verified attendance, and fee administration.",
  icons: {
    icon: "/images/vidya-sarthi-logo.jpg",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable}`}
      style={DEFAULT_LIGHT_CSS_VARS as React.CSSProperties}
    >
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <SplashGate />
        <a href="#main-content" className="vs-skip-link vs-sr-only">
          Skip to main content
        </a>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
