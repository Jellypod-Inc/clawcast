import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import { CodeBlock } from "../../../components/CodeBlock";
import { TagBadge } from "../../../components/TagBadge";
import { THEME } from "../../../lib/theme";
import type { SceneConfig, VideoScript } from "../../../types";

interface CodeSceneProps {
  scene: SceneConfig;
  script: VideoScript;
}

export const CodeScene: React.FC<CodeSceneProps> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const titleProgress = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 100 },
  });

  const subtitleProgress = spring({
    frame: Math.max(0, frame - 10),
    fps,
    config: { damping: 14, stiffness: 100 },
  });

  // Exit fade
  const exitOpacity = interpolate(
    frame,
    [durationInFrames - 12, durationInFrames],
    [1, 0],
    { extrapolateRight: "clamp", extrapolateLeft: "clamp" }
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
      {/* Scene title bar */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          marginBottom: 32,
          opacity: titleProgress,
          transform: `translateY(${(1 - titleProgress) * 20}px)`,
        }}
      >
        {/* Tags */}
        {scene.tags && scene.tags.length > 0 && (
          <div
            style={{
              display: "flex",
              gap: 10,
              marginBottom: 16,
            }}
          >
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
            textAlign: "center",
          }}
        >
          {scene.title}
        </h2>

        {scene.subtitle && (
          <p
            style={{
              fontFamily: THEME.fontSans,
              fontSize: 24,
              color: THEME.textMuted,
              margin: "12px 0 0",
              opacity: subtitleProgress,
              textAlign: "center",
              maxWidth: 900,
            }}
          >
            {scene.subtitle}
          </p>
        )}
      </div>

      {/* Code block */}
      {scene.code && (
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <CodeBlock
            code={scene.code.after}
            language={scene.code.language}
            filename={scene.code.filename}
            highlightLines={scene.code.highlightLines}
            typewriter={true}
            startFrom={20}
          />
        </div>
      )}
    </AbsoluteFill>
  );
};
