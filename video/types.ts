/**
 * Types for Remotion code video generation.
 * A VideoScript describes the full video as a sequence of scenes,
 * each with code blocks, narration text, and animation config.
 */

export interface CodeDiff {
  filename: string;
  language: string;
  /** Lines before the change (for diff view) */
  before?: string;
  /** Lines after the change */
  after: string;
  /** Line numbers to highlight */
  highlightLines?: number[];
}

export interface SceneConfig {
  /** Scene type determines layout and animation style */
  type: "intro" | "code" | "diff" | "summary";
  /** Title shown at the top of the scene */
  title: string;
  /** Narration / explanation text shown below or over the code */
  subtitle?: string;
  /** Duration in frames (at 30fps, 30 = 1 second) */
  durationInFrames: number;
  /** Code to display (for code/diff scenes) */
  code?: CodeDiff;
  /** Bullet points for summary scenes */
  bullets?: string[];
  /** Tags or labels (e.g. "breaking change", "new feature") */
  tags?: string[];
}

export interface VideoScript {
  /** Video title shown in intro */
  title: string;
  /** Subtitle / package name / repo */
  subtitle: string;
  /** Version or commit hash */
  version?: string;
  /** Ordered list of scenes */
  scenes: SceneConfig[];
  /** Overall theme */
  theme?: "dark" | "light";
}

/** Props passed to the main CodeVideo composition */
export interface CodeVideoProps {
  script: VideoScript;
}
