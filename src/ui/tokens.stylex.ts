import * as stylex from "@stylexjs/stylex";

/*
 * Constants, not variables: the overlay renders inside a closed shadow root where `:root`
 * custom properties never reach, so every value is inlined at build time.
 */

export const color = stylex.defineConsts({
  bg: "#1c1c1e",
  bgDeep: "#121214",
  surface: "#2a2a2c",
  surfaceHi: "#353538",
  surfacePress: "#3d3d41",
  line: "rgba(255,255,255,0.08)",
  lineStrong: "rgba(255,255,255,0.16)",
  text: "#f5f5f7",
  textMuted: "#a1a1a6",
  textFaint: "#6e6e73",
  accent: "#ff8a4c",
  accentHover: "#ff9c66",
  accentSoft: "rgba(255,138,76,0.16)",
  onAccent: "#1c1c1e",
  yellow: "#f2c94c",
  yellowSoft: "rgba(242,201,76,0.18)",
  blue: "#7fb0ff",
  blueSoft: "rgba(127,176,255,0.18)",
  danger: "#ff6b6b",
  dangerSoft: "rgba(255,107,107,0.16)",
  warnBg: "#4a3f24",
  warnLine: "rgba(242,201,76,0.35)",
  warnText: "#f5d98b",
  scrim: "rgba(10,10,12,0.72)",
});

export const space = stylex.defineConsts({
  xxs: "4px",
  xs: "8px",
  sm: "12px",
  md: "16px",
  lg: "24px",
  xl: "32px",
  xxl: "48px",
});

export const radius = stylex.defineConsts({
  sm: "10px",
  md: "14px",
  lg: "20px",
  xl: "28px",
  pill: "999px",
});

export const font = stylex.defineConsts({
  family: '"Inter", "Segoe UI Variable Text", "Segoe UI", -apple-system, system-ui, sans-serif',
  mono: '"Cascadia Mono", "SF Mono", ui-monospace, monospace',
  xs: "12px",
  sm: "14px",
  md: "16px",
  lg: "20px",
  xl: "28px",
  xxl: "40px",
  hero: "56px",
});

export const motion = stylex.defineConsts({
  easeOut: "cubic-bezier(0.23, 1, 0.32, 1)",
  easeInOut: "cubic-bezier(0.77, 0, 0.175, 1)",
  press: "160ms",
  fast: "180ms",
  base: "240ms",
});
