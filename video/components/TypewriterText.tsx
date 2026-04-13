import React from "react";
import { useCurrentFrame, interpolate } from "remotion";
import { THEME } from "../lib/theme";

interface TypewriterTextProps {
  text: string;
  fontSize?: number;
  color?: string;
  /** Frames per character */
  speed?: number;
  /** Frame to start the animation */
  startFrom?: number;
  /** Show blinking cursor */
  showCursor?: boolean;
  fontFamily?: string;
  fontWeight?: number;
}

export const TypewriterText: React.FC<TypewriterTextProps> = ({
  text,
  fontSize = 32,
  color = THEME.text,
  speed = 2,
  startFrom = 0,
  showCursor = true,
  fontFamily = THEME.fontSans,
  fontWeight = 400,
}) => {
  const frame = useCurrentFrame();
  const adjustedFrame = Math.max(0, frame - startFrom);

  const charsToShow = Math.min(
    text.length,
    Math.floor(adjustedFrame / speed)
  );

  const visibleText = text.slice(0, charsToShow);
  const isDone = charsToShow >= text.length;

  // Cursor blinks when typing is done
  const cursorOpacity = isDone
    ? Math.floor(frame / 15) % 2 === 0
      ? 1
      : 0
    : 1;

  const containerOpacity = interpolate(adjustedFrame, [0, 5], [0, 1], {
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        opacity: containerOpacity,
        display: "flex",
        alignItems: "center",
      }}
    >
      <span
        style={{
          fontFamily,
          fontSize,
          fontWeight,
          color,
          lineHeight: 1.5,
        }}
      >
        {visibleText}
      </span>
      {showCursor && (
        <span
          style={{
            fontFamily,
            fontSize,
            fontWeight,
            color: THEME.accent,
            opacity: cursorOpacity,
            marginLeft: 2,
          }}
        >
          |
        </span>
      )}
    </div>
  );
};
