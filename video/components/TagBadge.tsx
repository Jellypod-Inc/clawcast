import React from "react";
import {
  useCurrentFrame,
  useVideoConfig,
  spring,
} from "remotion";
import { THEME } from "../lib/theme";

interface TagBadgeProps {
  text: string;
  color?: string;
  /** Stagger delay for multiple badges */
  index?: number;
}

const TAG_COLORS: Record<string, string> = {
  "breaking change": THEME.red,
  "new feature": THEME.green,
  "bug fix": THEME.accent,
  "refactor": THEME.purple,
  "performance": THEME.accentSecondary,
  "dependency": THEME.textMuted,
};

export const TagBadge: React.FC<TagBadgeProps> = ({
  text,
  color,
  index = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const badgeColor = color || TAG_COLORS[text.toLowerCase()] || THEME.accentSecondary;
  const delay = index * 5;

  const progress = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 12, stiffness: 150 },
  });

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "6px 16px",
        borderRadius: 20,
        background: `${badgeColor}22`,
        border: `1px solid ${badgeColor}66`,
        opacity: progress,
        transform: `scale(${progress}) translateY(${(1 - progress) * 10}px)`,
      }}
    >
      <span
        style={{
          fontFamily: THEME.fontMono,
          fontSize: 18,
          color: badgeColor,
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: 1,
        }}
      >
        {text}
      </span>
    </div>
  );
};
