import React from "react";
import { useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { THEME } from "../lib/theme";

interface SceneTransitionProps {
  type?: "wipe" | "fade" | "zoom";
  durationInFrames?: number;
  children: React.ReactNode;
}

export const SceneTransition: React.FC<SceneTransitionProps> = ({
  type = "fade",
  durationInFrames = 15,
  children,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames: totalDuration } = useVideoConfig();

  // Entrance animation
  const enterProgress = interpolate(frame, [0, durationInFrames], [0, 1], {
    extrapolateRight: "clamp",
    extrapolateLeft: "clamp",
  });

  // Exit animation
  const exitStart = totalDuration - durationInFrames;
  const exitProgress = interpolate(
    frame,
    [exitStart, totalDuration],
    [1, 0],
    {
      extrapolateRight: "clamp",
      extrapolateLeft: "clamp",
    }
  );

  const progress = Math.min(enterProgress, exitProgress);

  let style: React.CSSProperties;

  if (type === "wipe") {
    style = {
      clipPath: `inset(0 ${(1 - progress) * 100}% 0 0)`,
    };
  } else if (type === "zoom") {
    style = {
      opacity: progress,
      transform: `scale(${0.8 + progress * 0.2})`,
    };
  } else {
    style = {
      opacity: progress,
    };
  }

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        position: "absolute",
        top: 0,
        left: 0,
        background: THEME.bg,
        ...style,
      }}
    >
      {children}
    </div>
  );
};
