import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import { THEME } from "../../../lib/theme";
import type { SceneConfig, VideoScript } from "../../../types";

interface IntroSceneProps {
  scene: SceneConfig;
  script: VideoScript;
}

export const IntroScene: React.FC<IntroSceneProps> = ({ scene, script }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // Background gradient animation
  const gradientAngle = interpolate(frame, [0, durationInFrames], [135, 145]);

  // Title animation
  const titleProgress = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 80 },
  });

  // Subtitle animation (delayed)
  const subtitleProgress = spring({
    frame: Math.max(0, frame - 15),
    fps,
    config: { damping: 14, stiffness: 80 },
  });

  // Version badge
  const versionProgress = spring({
    frame: Math.max(0, frame - 30),
    fps,
    config: { damping: 12, stiffness: 120 },
  });

  // Accent line
  const lineWidth = interpolate(frame, [10, 40], [0, 300], {
    extrapolateRight: "clamp",
    extrapolateLeft: "clamp",
  });

  // Exit fade
  const exitOpacity = interpolate(
    frame,
    [durationInFrames - 15, durationInFrames],
    [1, 0],
    { extrapolateRight: "clamp", extrapolateLeft: "clamp" }
  );

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(${gradientAngle}deg, ${THEME.bg} 0%, ${THEME.bgSecondary} 100%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        opacity: exitOpacity,
      }}
    >
      {/* Decorative grid background */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `
            linear-gradient(${THEME.border}33 1px, transparent 1px),
            linear-gradient(90deg, ${THEME.border}33 1px, transparent 1px)
          `,
          backgroundSize: "60px 60px",
          opacity: 0.3,
        }}
      />

      {/* Title */}
      <div
        style={{
          opacity: titleProgress,
          transform: `translateY(${(1 - titleProgress) * 30}px)`,
          fontFamily: THEME.fontSans,
          fontSize: 72,
          fontWeight: 800,
          color: THEME.text,
          textAlign: "center",
          maxWidth: 1200,
          lineHeight: 1.2,
          zIndex: 1,
        }}
      >
        {script.title}
      </div>

      {/* Accent line */}
      <div
        style={{
          width: lineWidth,
          height: 4,
          background: `linear-gradient(90deg, ${THEME.accent}, ${THEME.accentSecondary})`,
          borderRadius: 2,
          margin: "24px 0",
          zIndex: 1,
        }}
      />

      {/* Subtitle */}
      <div
        style={{
          opacity: subtitleProgress,
          transform: `translateY(${(1 - subtitleProgress) * 20}px)`,
          fontFamily: THEME.fontMono,
          fontSize: 28,
          color: THEME.textMuted,
          textAlign: "center",
          zIndex: 1,
        }}
      >
        {script.subtitle}
      </div>

      {/* Version badge */}
      {script.version && (
        <div
          style={{
            opacity: versionProgress,
            transform: `scale(${versionProgress})`,
            marginTop: 32,
            padding: "10px 28px",
            borderRadius: 24,
            background: `${THEME.accent}15`,
            border: `2px solid ${THEME.accent}`,
            fontFamily: THEME.fontMono,
            fontSize: 24,
            fontWeight: 600,
            color: THEME.accent,
            zIndex: 1,
          }}
        >
          {script.version}
        </div>
      )}
    </AbsoluteFill>
  );
};
