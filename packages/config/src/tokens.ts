/**
 * Vidya Sarthi — Centralized Design Tokens (Stitch Canvas Design System)
 *
 * Palette:
 * - Primary:   Cobalt (#005AC2, hover #004395, tint #EDF0FF, soft #D8E2FF)
 * - Surfaces:  #FEFBFF (canvas), #FFFFFF (cards), #EAF1FF (dim), #D5E3FC (high)
 * - Ink:       #0D1C2E (on-surface), #424754 (variant), #C2C6D6 (outline-variant)
 * - Accents:   Berry (#E82555 / #BE003E / #FFECED), Honey (#F7C566 / #FFEFD7),
 *              Lemon (#FDF06F / #FFF9C4), Success (#1B6E41 / #E2F4EA)
 *
 * Typography:
 * - Display / Headline: Fraunces (600/700)
 * - Title / Body / Label: Inter (400/600)
 */

export const BRAND_PALETTE = {
  cobalt: {
    vivid: "#3B82F6",
    onCobalt: "#001A42",
    primary: "#005AC2",
    onPrimary: "#FFFFFF",
    hover: "#004395",
    tint: "#EDF0FF",
    onTint: "#002E6A",
    soft: "#D8E2FF",
  },
  surface: {
    base: "#FEFBFF",
    dim: "#EAF1FF",
    lowest: "#FFFFFF",
    containerLow: "#EDF0FF",
    container: "#EAF1FF",
    containerHigh: "#D5E3FC",
  },
  ink: {
    primary: "#0D1C2E",
    secondary: "#424754",
    outline: "#727785",
    outlineVariant: "#C2C6D6",
  },
  honey: {
    base: "#F7C566",
    onHoney: "#271900",
    tint: "#FFEFD7",
    onTint: "#412D00",
  },
  lemon: {
    base: "#FDF06F",
    onLemon: "#1F1C00",
    tint: "#FFF9C4",
    onTint: "#363100",
  },
  berry: {
    base: "#E82555",
    onBerry: "#220008",
    deep: "#BE003E",
    onDeep: "#FFFFFF",
    tint: "#FFECED",
    onTint: "#67001E",
  },
  success: {
    base: "#1B6E41",
    onSuccess: "#FFFFFF",
    container: "#E2F4EA",
    onContainer: "#0D4024",
  },
} as const;

export type ThemeMode = "light" | "dark";

export interface SemanticThemeTokens {
  mode: ThemeMode;
  backgroundPrimary: string;
  backgroundSecondary: string;
  surfaceElevated: string;
  surfaceMuted: string;
  surfaceBrand: string;
  surfaceBrandStrong: string;
  surfaceAccent: string;
  surfaceAccentSoft: string;
  textPrimary: string;
  textSecondary: string;
  textOnBrand: string;
  textOnAccent: string;
  borderSubtle: string;
  borderStrong: string;
  focusRing: string;
  statusSuccessBg: string;
  statusSuccessText: string;
  statusSuccessBorder: string;
  statusWarningBg: string;
  statusWarningText: string;
  statusWarningBorder: string;
  statusDangerBg: string;
  statusDangerText: string;
  statusDangerBorder: string;
}

export const LIGHT_THEME: SemanticThemeTokens = {
  mode: "light",
  backgroundPrimary: BRAND_PALETTE.surface.base,
  backgroundSecondary: BRAND_PALETTE.cobalt.tint,
  surfaceElevated: BRAND_PALETTE.surface.lowest,
  surfaceMuted: BRAND_PALETTE.surface.containerHigh,
  surfaceBrand: BRAND_PALETTE.cobalt.primary,
  surfaceBrandStrong: BRAND_PALETTE.cobalt.hover,
  surfaceAccent: BRAND_PALETTE.cobalt.soft,
  surfaceAccentSoft: BRAND_PALETTE.cobalt.tint,
  textPrimary: BRAND_PALETTE.ink.primary,
  textSecondary: BRAND_PALETTE.ink.secondary,
  textOnBrand: BRAND_PALETTE.cobalt.onPrimary,
  textOnAccent: BRAND_PALETTE.cobalt.onTint,
  borderSubtle: BRAND_PALETTE.ink.outlineVariant,
  borderStrong: BRAND_PALETTE.cobalt.primary,
  focusRing: BRAND_PALETTE.cobalt.primary,
  statusSuccessBg: BRAND_PALETTE.success.container,
  statusSuccessText: BRAND_PALETTE.success.onContainer,
  statusSuccessBorder: BRAND_PALETTE.success.base,
  statusWarningBg: BRAND_PALETTE.honey.tint,
  statusWarningText: BRAND_PALETTE.honey.onTint,
  statusWarningBorder: BRAND_PALETTE.honey.base,
  statusDangerBg: BRAND_PALETTE.berry.tint,
  statusDangerText: BRAND_PALETTE.berry.onTint,
  statusDangerBorder: BRAND_PALETTE.berry.deep,
};

export const DARK_THEME: SemanticThemeTokens = {
  mode: "dark",
  backgroundPrimary: "#08121E",
  backgroundSecondary: "#0D1C2E",
  surfaceElevated: "#14273F",
  surfaceMuted: "#1E3654",
  surfaceBrand: BRAND_PALETTE.cobalt.vivid,
  surfaceBrandStrong: BRAND_PALETTE.cobalt.primary,
  surfaceAccent: BRAND_PALETTE.lemon.base,
  surfaceAccentSoft: "#1B3355",
  textPrimary: "#F5F8FF",
  textSecondary: "#C2C6D6",
  textOnBrand: "#FFFFFF",
  textOnAccent: BRAND_PALETTE.lemon.onLemon,
  borderSubtle: "#2D4666",
  borderStrong: BRAND_PALETTE.cobalt.vivid,
  focusRing: BRAND_PALETTE.lemon.base,
  statusSuccessBg: "#0D4024",
  statusSuccessText: "#E2F4EA",
  statusSuccessBorder: "#34A867",
  statusWarningBg: "#412D00",
  statusWarningText: "#FFEFD7",
  statusWarningBorder: "#F7C566",
  statusDangerBg: "#40000F",
  statusDangerText: "#FFECED",
  statusDangerBorder: "#E82555",
};

export const TYPOGRAPHY_TOKENS = {
  fontFamily: {
    display: "Fraunces",
    heading: "Fraunces",
    body: "Inter",
    monoFallback: "ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  fontWeights: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  scale: {
    display: { fontSize: 40, lineHeight: 1.2, letterSpacing: -0.5 },
    h1: { fontSize: 32, lineHeight: 1.25, letterSpacing: -0.25 },
    h2: { fontSize: 24, lineHeight: 1.33, letterSpacing: -0.15 },
    h3: { fontSize: 20, lineHeight: 1.4, letterSpacing: 0 },
    bodyLarge: { fontSize: 16, lineHeight: 1.5, letterSpacing: 0 },
    body: { fontSize: 14, lineHeight: 1.43, letterSpacing: 0 },
    bodySmall: { fontSize: 12, lineHeight: 1.35, letterSpacing: 0.1 },
    label: { fontSize: 14, lineHeight: 1.43, letterSpacing: 0.1 },
    caption: { fontSize: 12, lineHeight: 1.2, letterSpacing: 0.3 },
  },
} as const;

export const SPACING_TOKENS = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

export const RADIUS_TOKENS = {
  none: 0,
  sm: 6,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 9999,
} as const;

export const SHADOW_TOKENS = {
  none: "none",
  sm: "0 1px 2px rgba(13, 28, 46, 0.05)",
  md: "0 4px 12px rgba(13, 28, 46, 0.08)",
  lg: "0 12px 28px rgba(13, 28, 46, 0.12)",
  nativeSm: {
    shadowColor: BRAND_PALETTE.ink.primary,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 2,
  },
  nativeMd: {
    shadowColor: BRAND_PALETTE.ink.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
} as const;

export const MOTION_TOKENS = {
  durationFastMs: 150,
  durationNormalMs: 250,
  durationSlowMs: 350,
  easingStandard: "cubic-bezier(0.2, 0, 0, 1)",
} as const;

export const APP_CONFIG = {
  appName: "Vidya Sarthi",
  tagline: "Trusted home tuition, verified in person.",
  minTouchTargetPx: 48,
} as const;
