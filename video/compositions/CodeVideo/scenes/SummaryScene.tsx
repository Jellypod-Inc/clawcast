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

interface SummarySceneProps {
  scene: SceneConfig;
  script: VideoScript;
}

export const SummaryScene: React.FC<SummarySceneProps> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const titleProgress = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 100 },
  });

  const exitOpacity = interpolate(
    frame,
    [durationInFrames - 12, durationInFrames],
    [1, 0],
    { extrapolateRight: "clamp", extrapolateLeft: "clamp" }
  );

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(150deg, ${THEME.bg} 0%, ${THEME.bgSecondary} 100%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "60px 120px",
        opacity: exitOpacity,
      }}
    >
      {/* Title */}
      <div
        style={{
          opacity: titleProgress,
          transform: `translateY(${(1 - titleProgress) * 20}px)`,
          fontFamily: THEME.fontSans,
          fontSize: 52,
          fontWeight: 800,
          color: THEME.text,
          marginBottom: 48,
          textAlign: "center",
        }}
      >
        {scene.title}
      </div>

      {/* Bullet points */}
      {scene.bullets && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 20,
            maxWidth: 1000,
            width: "100%",
          }}
        >
          {scene.bullets.map((bullet, i) => {
            const bulletDelay = 15 + i * 12;
            const bulletProgress = spring({
              frame: Math.max(0, frame - bulletDelay),
              fps,
              config: { damping: 12, stiffness: 100 },
            });

            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 20,
                  opacity: bulletProgress,
                  transform: `translateX(${(1 - bulletProgress) * 40}px)`,
                }}
              >
                {/* Bullet icon */}
                <div
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: "50%",
                    background: `linear-gradient(135deg, ${THEME.accent}, ${THEME.accentSecondary})`,
                    marginTop: 12,
                    flexShrink: 0,
                  }}
                />
                <span
                  style={{
                    fontFamily: THEME.fontSans,
                    fontSize: 30,
                    color: THEME.text,
                    lineHeight: 1.5,
                  }}
                >
                  {bullet}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Subtitle at bottom */}
      {scene.subtitle && (
        <div
          style={{
            marginTop: 48,
            fontFamily: THEME.fontMono,
            fontSize: 22,
            color: THEME.textMuted,
            opacity: interpolate(frame, [40, 55], [0, 1], {
              extrapolateRight: "clamp",
              extrapolateLeft: "clamp",
            }),
          }}
        >
          {scene.subtitle}
        </div>
      )}
    </AbsoluteFill>
  );
};
