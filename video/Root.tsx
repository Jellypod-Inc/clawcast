import React from "react";
import { Composition } from "remotion";
import { CodeVideo } from "./compositions/CodeVideo";
import { calculateDuration } from "./compositions/CodeVideo/calculate-duration";
import { VIDEO_CONFIG } from "./lib/theme";
import { EXAMPLE_SCRIPT } from "./lib/example-data";

/**
 * Remotion Root - registers all video compositions.
 * This is the entry point for Remotion Studio (`npx remotion studio`).
 */
export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="CodeVideo"
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        component={CodeVideo as any}
        durationInFrames={calculateDuration(EXAMPLE_SCRIPT)}
        fps={VIDEO_CONFIG.fps}
        width={VIDEO_CONFIG.width}
        height={VIDEO_CONFIG.height}
        defaultProps={{
          script: EXAMPLE_SCRIPT,
        }}
      />
    </>
  );
};
