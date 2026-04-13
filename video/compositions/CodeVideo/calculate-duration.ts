import type { VideoScript } from "../../types";

/**
 * Calculate total duration in frames from a VideoScript.
 */
export function calculateDuration(script: VideoScript): number {
  return script.scenes.reduce(
    (total, scene) => total + scene.durationInFrames,
    0
  );
}
