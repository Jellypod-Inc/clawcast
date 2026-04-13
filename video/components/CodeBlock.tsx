import React, { useEffect, useState } from "react";
import {
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import { codeToHtml } from "shiki";
import { THEME } from "../lib/theme";

interface CodeBlockProps {
  code: string;
  language: string;
  filename?: string;
  highlightLines?: number[];
  /** Whether to animate lines appearing one by one */
  typewriter?: boolean;
  /** Delay before animation starts (in frames) */
  startFrom?: number;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({
  code,
  language,
  filename,
  highlightLines = [],
  typewriter = true,
  startFrom = 0,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [highlightedHtml, setHighlightedHtml] = useState<string>("");

  useEffect(() => {
    codeToHtml(code, {
      lang: language,
      theme: "tokyo-night",
    }).then(setHighlightedHtml);
  }, [code, language]);

  const lines = code.split("\n");
  const adjustedFrame = Math.max(0, frame - startFrom);

  // Container entrance animation
  const containerScale = spring({
    frame: adjustedFrame,
    fps,
    config: { damping: 15, stiffness: 120 },
  });

  const containerOpacity = interpolate(adjustedFrame, [0, 8], [0, 1], {
    extrapolateRight: "clamp",
  });

  // How many lines to show (typewriter effect)
  const framesPerLine = 4;
  const visibleLines = typewriter
    ? Math.min(
        lines.length,
        Math.floor(adjustedFrame / framesPerLine) + 1
      )
    : lines.length;

  return (
    <div
      style={{
        opacity: containerOpacity,
        transform: `scale(${0.95 + containerScale * 0.05})`,
        width: "85%",
        maxWidth: 1400,
        margin: "0 auto",
      }}
    >
      {/* File tab */}
      {filename && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 20px",
            background: THEME.bgCode,
            borderTopLeftRadius: 12,
            borderTopRightRadius: 12,
            borderBottom: `1px solid ${THEME.codeBorder}`,
          }}
        >
          <div
            style={{
              display: "flex",
              gap: 6,
            }}
          >
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: "50%",
                background: THEME.red,
              }}
            />
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: "50%",
                background: THEME.accent,
              }}
            />
            <div
              style={{
                width: 12,
                height: 12,
                borderRadius: "50%",
                background: THEME.green,
              }}
            />
          </div>
          <span
            style={{
              fontFamily: THEME.fontMono,
              fontSize: 16,
              color: THEME.textMuted,
              marginLeft: 12,
            }}
          >
            {filename}
          </span>
        </div>
      )}

      {/* Code area */}
      <div
        style={{
          background: THEME.bgCode,
          borderRadius: filename ? "0 0 12px 12px" : 12,
          padding: "24px 0",
          overflow: "hidden",
          border: `1px solid ${THEME.codeBorder}`,
          borderTop: filename ? "none" : `1px solid ${THEME.codeBorder}`,
        }}
      >
        {lines.slice(0, visibleLines).map((line, i) => {
          const lineFrame = Math.max(0, adjustedFrame - i * framesPerLine);
          const lineOpacity = typewriter
            ? interpolate(lineFrame, [0, 3], [0, 1], {
                extrapolateRight: "clamp",
              })
            : 1;

          const isHighlighted = highlightLines.includes(i + 1);

          // Highlight animation
          const highlightOpacity =
            isHighlighted && adjustedFrame > visibleLines * framesPerLine
              ? interpolate(
                  adjustedFrame - visibleLines * framesPerLine,
                  [0, 15],
                  [0, 0.15],
                  { extrapolateRight: "clamp" }
                )
              : 0;

          return (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                padding: "2px 24px",
                opacity: lineOpacity,
                background: isHighlighted
                  ? `rgba(245, 158, 11, ${highlightOpacity})`
                  : "transparent",
                borderLeft: isHighlighted
                  ? `3px solid ${THEME.accent}`
                  : "3px solid transparent",
              }}
            >
              {/* Line number */}
              <span
                style={{
                  fontFamily: THEME.fontMono,
                  fontSize: 18,
                  color: THEME.textMuted,
                  width: 48,
                  textAlign: "right",
                  marginRight: 24,
                  userSelect: "none",
                  opacity: 0.5,
                }}
              >
                {i + 1}
              </span>
              {/* Code line */}
              <span
                style={{
                  fontFamily: THEME.fontMono,
                  fontSize: 22,
                  color: THEME.text,
                  whiteSpace: "pre",
                }}
                dangerouslySetInnerHTML={{
                  __html: getHighlightedLine(highlightedHtml, i) || escapeHtml(line),
                }}
              />
            </div>
          );
        })}

        {/* Blinking cursor on the last visible line */}
        {typewriter && visibleLines < lines.length && (
          <div
            style={{
              display: "flex",
              padding: "2px 24px",
              paddingLeft: 96,
            }}
          >
            <span
              style={{
                fontFamily: THEME.fontMono,
                fontSize: 22,
                color: THEME.accent,
                opacity: Math.floor(frame / 10) % 2 === 0 ? 1 : 0,
              }}
            >
              |
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

/** Extract a single line's HTML from Shiki output */
function getHighlightedLine(html: string, lineIndex: number): string {
  if (!html) return "";
  // Shiki wraps each line in a <span class="line"> element
  const lineRegex = /<span class="line">(.*?)<\/span>/g;
  let match;
  let i = 0;
  while ((match = lineRegex.exec(html)) !== null) {
    if (i === lineIndex) {
      return match[1];
    }
    i++;
  }
  return "";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
