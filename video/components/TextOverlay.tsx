import React from "react";
import {
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import { THEME } from "../lib/theme";

interface TextOverlayProps {
  text: string;
  fontSize?: number;
  color?: string;
  /** Position from top as percentage */
  top?: string;
  /** Animation style */
  animation?: "spring" | "fade" | "slide-up";
  /** Frame delay */
  startFrom?: number;
  fontWeight?: number;
  maxWidth?: number;
}

export const TextOverlay: React.FC<TextOverlayProps> = ({
  text,
  fontSize = 48,
  color = THEME.text,
  top = "50%",
  animation = "spring",
  startFrom = 0,
  fontWeight = 700,
  maxWidth = 1200,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const adjustedFrame = Math.max(0, frame - startFrom);

  let opacity: number;
  let transform: string;

  if (animation === "spring") {
    const progress = spring({
      frame: adjustedFrame,
      fps,
      config: { damping: 12, stiffness: 100 },
    });
    opacity = progress;
    transform = `translateY(${interpolate(progress, [0, 1], [40, 0])}px) scale(${interpolate(progress, [0, 1], [0.9, 1])})`;
  } else if (animation === "slide-up") {
    opacity = interpolate(adjustedFrame, [0, 12], [0, 1], {
      extrapolateRight: "clamp",
    });
    const y = interpolate(adjustedFrame, [0, 15], [60, 0], {
      extrapolateRight: "clamp",
    });
    transform = `translateY(${y}px)`;
  } else {
    opacity = interpolate(adjustedFrame, [0, 15], [0, 1], {
      extrapolateRight: "clamp",
    });
    transform = "none";
  }

  return (
    <div
      style={{
        position: "absolute",
        top,
        left: "50%",
        transform: `translateX(-50%) ${transform}`,
        opacity,
        fontFamily: THEME.fontSans,
        fontSize,
        fontWeight,
        color,
        textAlign: "center",
        maxWidth,
        lineHeight: 1.3,
      }}
    >
      {text}
    </div>
  );
};
