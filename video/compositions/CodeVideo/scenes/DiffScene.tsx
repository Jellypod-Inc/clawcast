import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import { THEME } from "../../../lib/theme";
import { TagBadge } from "../../../components/TagBadge";
import type { SceneConfig, VideoScript } from "../../../types";

interface DiffSceneProps {
  scene: SceneConfig;
  script: VideoScript;
}

export const DiffScene: React.FC<DiffSceneProps> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const titleProgress = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 100 },
  });

  // Show "before" first, then transition to "after"
  const beforeLines = (scene.code?.before || "").split("\n");
  const afterLines = (scene.code?.after || "").split("\n");

  const transitionFrame = Math.floor(durationInFrames * 0.4);
  const showAfter = frame > transitionFrame;

  const beforeOpacity = interpolate(
    frame,
    [transitionFrame - 15, transitionFrame],
    [1, 0],
    { extrapolateRight: "clamp", extrapolateLeft: "clamp" }
  );

  const afterOpacity = interpolate(
    frame,
    [transitionFrame, transitionFrame + 15],
    [0, 1],
    { extrapolateRight: "clamp", extrapolateLeft: "clamp" }
  );

  const exitOpacity = interpolate(
    frame,
    [durationInFrames - 12, durationInFrames],
    [1, 0],
    { extrapolateRight: "clamp", extrapolateLeft: "clamp" }
  );

  const renderCodeLines = (
    lines: string[],
    type: "before" | "after",
    opacity: number
  ) => (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity,
        padding: "24px 0",
        overflow: "hidden",
      }}
    >
      {/* Label */}
      <div
        style={{
          position: "absolute",
          top: 16,
          right: 24,
          fontFamily: THEME.fontMono,
          fontSize: 16,
          color: type === "before" ? THEME.red : THEME.green,
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: 1,
          opacity: 0.7,
        }}
      >
        {type === "before" ? "BEFORE" : "AFTER"}
      </div>

      {lines.map((line, i) => {
        const isRemoved = type === "before" && line.startsWith("-");
        const isAdded = type === "after" && line.startsWith("+");
        const displayLine = isRemoved || isAdded ? line.slice(1) : line;

        return (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              padding: "3px 24px",
              background: isRemoved
                ? `${THEME.red}15`
                : isAdded
                  ? `${THEME.green}15`
                  : "transparent",
              borderLeft: isRemoved
                ? `3px solid ${THEME.red}`
                : isAdded
                  ? `3px solid ${THEME.green}`
                  : "3px solid transparent",
            }}
          >
            <span
              style={{
                fontFamily: THEME.fontMono,
                fontSize: 14,
                width: 20,
                color: isRemoved
                  ? THEME.red
                  : isAdded
                    ? THEME.green
                    : "transparent",
                marginRight: 12,
              }}
            >
              {isRemoved ? "-" : isAdded ? "+" : " "}
            </span>
            <span
              style={{
                fontFamily: THEME.fontMono,
                fontSize: 20,
                color: isRemoved
                  ? THEME.red
                  : isAdded
                    ? THEME.green
                    : THEME.text,
                whiteSpace: "pre",
              }}
            >
              {displayLine}
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <AbsoluteFill
      style={{
        background: THEME.bg,
        padding: "48px 0",
        display: "flex",
        flexDirection: "column",
        opacity: exitOpacity,
      }}
    >
      {/* Title */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          marginBottom: 24,
          opacity: titleProgress,
          transform: `translateY(${(1 - titleProgress) * 20}px)`,
        }}
      >
        {scene.tags && scene.tags.length > 0 && (
          <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
            {scene.tags.map((tag, i) => (
              <TagBadge key={tag} text={tag} index={i} />
            ))}
          </div>
        )}
        <h2
          style={{
            fontFamily: THEME.fontSans,
            fontSize: 42,
            fontWeight: 700,
            color: THEME.text,
            margin: 0,
          }}
        >
          {scene.title}
        </h2>
        {scene.subtitle && (
          <p
            style={{
              fontFamily: THEME.fontSans,
              fontSize: 22,
              color: THEME.textMuted,
              margin: "8px 0 0",
            }}
          >
            {scene.subtitle}
          </p>
        )}
      </div>

      {/* Diff viewer */}
      <div
        style={{
          flex: 1,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <div
          style={{
            width: "85%",
            maxWidth: 1400,
            position: "relative",
            background: THEME.bgCode,
            borderRadius: 12,
            border: `1px solid ${THEME.codeBorder}`,
            overflow: "hidden",
            minHeight: 400,
          }}
        >
          {/* Filename tab */}
          {scene.code?.filename && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 20px",
                borderBottom: `1px solid ${THEME.codeBorder}`,
              }}
            >
              <div style={{ display: "flex", gap: 6 }}>
                <div style={{ width: 12, height: 12, borderRadius: "50%", background: THEME.red }} />
                <div style={{ width: 12, height: 12, borderRadius: "50%", background: THEME.accent }} />
                <div style={{ width: 12, height: 12, borderRadius: "50%", background: THEME.green }} />
              </div>
              <span
                style={{
                  fontFamily: THEME.fontMono,
                  fontSize: 16,
                  color: THEME.textMuted,
                  marginLeft: 12,
                }}
              >
                {scene.code.filename}
              </span>
            </div>
          )}

          {renderCodeLines(beforeLines, "before", beforeOpacity)}
          {renderCodeLines(afterLines, "after", afterOpacity)}
        </div>
      </div>
    </AbsoluteFill>
  );
};
