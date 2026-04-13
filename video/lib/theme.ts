/**
 * Fireship-inspired dark theme constants for code videos.
 */

export const THEME = {
  bg: "#0f0f0f",
  bgSecondary: "#1a1a2e",
  bgCode: "#16161e",
  text: "#e4e4e7",
  textMuted: "#71717a",
  accent: "#f59e0b",
  accentSecondary: "#3b82f6",
  green: "#22c55e",
  red: "#ef4444",
  purple: "#a855f7",
  border: "#27272a",
  codeBorder: "#2e2e3a",
  fontMono: "'JetBrains Mono', 'Fira Code', 'SF Mono', monospace",
  fontSans: "'Inter', 'SF Pro', system-ui, sans-serif",
} as const;

export const VIDEO_CONFIG = {
  width: 1920,
  height: 1080,
  fps: 30,
} as const;

/** Standard durations in frames (at 30fps) */
export const DURATIONS = {
  introScene: 90, // 3s
  codeScene: 180, // 6s
  diffScene: 210, // 7s
  summaryScene: 120, // 4s
  transitionOverlap: 15, // 0.5s
} as const;
