import type { VideoScript, SceneConfig } from "../types";
import { DURATIONS } from "./theme";

/**
 * Represents a single file change from a git commit.
 */
export interface CommitFileChange {
  filename: string;
  language: string;
  /** The diff patch content */
  patch: string;
  /** Number of additions */
  additions: number;
  /** Number of deletions */
  deletions: number;
}

/**
 * Represents a parsed git commit.
 */
export interface CommitData {
  hash: string;
  message: string;
  author: string;
  /** ISO date string */
  date: string;
  /** Repository name */
  repo: string;
  /** Changed files with their diffs */
  files: CommitFileChange[];
}

/**
 * Represents an npm package release.
 */
export interface NpmReleaseData {
  packageName: string;
  version: string;
  /** Parsed changelog sections */
  changes: {
    type: "feature" | "fix" | "breaking" | "refactor" | "other";
    description: string;
    /** Optional code example */
    code?: {
      language: string;
      content: string;
      filename?: string;
    };
  }[];
}

/**
 * Convert a git commit into a VideoScript.
 */
export function commitToVideoScript(commit: CommitData): VideoScript {
  const scenes: SceneConfig[] = [];

  // Intro scene
  scenes.push({
    type: "intro",
    title: commit.message.split("\n")[0],
    durationInFrames: DURATIONS.introScene,
  });

  // Create a scene for each changed file
  for (const file of commit.files) {
    const { beforeLines, afterLines } = parsePatch(file.patch);
    const hasBefore = beforeLines.length > 0;

    if (hasBefore) {
      // Diff scene for modifications
      scenes.push({
        type: "diff",
        title: file.filename,
        subtitle: `${file.additions} additions, ${file.deletions} deletions`,
        durationInFrames: DURATIONS.diffScene,
        tags: categorizeChange(file),
        code: {
          filename: file.filename,
          language: file.language,
          before: beforeLines.join("\n"),
          after: afterLines.join("\n"),
        },
      });
    } else {
      // Code scene for new files
      scenes.push({
        type: "code",
        title: file.filename,
        subtitle: `New file - ${file.additions} lines`,
        durationInFrames: DURATIONS.codeScene,
        tags: ["new file"],
        code: {
          filename: file.filename,
          language: file.language,
          after: afterLines.join("\n"),
        },
      });
    }
  }

  // Summary scene
  scenes.push({
    type: "summary",
    title: "Summary",
    durationInFrames: DURATIONS.summaryScene,
    bullets: generateCommitBullets(commit),
  });

  return {
    title: commit.message.split("\n")[0],
    subtitle: `${commit.repo} @ ${commit.hash.slice(0, 7)}`,
    version: commit.hash.slice(0, 7),
    scenes,
  };
}

/**
 * Convert an npm release into a VideoScript.
 */
export function npmReleaseToVideoScript(release: NpmReleaseData): VideoScript {
  const scenes: SceneConfig[] = [];

  // Intro
  scenes.push({
    type: "intro",
    title: `What's New in ${release.packageName}`,
    durationInFrames: DURATIONS.introScene,
  });

  // Scene per change
  for (const change of release.changes) {
    if (change.code) {
      scenes.push({
        type: "code",
        title: change.description,
        durationInFrames: DURATIONS.codeScene,
        tags: [changeTypeToTag(change.type)],
        code: {
          filename: change.code.filename || `example.${change.code.language}`,
          language: change.code.language,
          after: change.code.content,
        },
      });
    } else {
      // Text-only change becomes a short code scene with subtitle
      scenes.push({
        type: "code",
        title: change.description,
        subtitle: changeTypeToTag(change.type),
        durationInFrames: Math.floor(DURATIONS.codeScene * 0.6),
        tags: [changeTypeToTag(change.type)],
      });
    }
  }

  // Summary
  scenes.push({
    type: "summary",
    title: "Key Changes",
    durationInFrames: DURATIONS.summaryScene,
    bullets: release.changes.map((c) => c.description),
    subtitle: `npm install ${release.packageName}@${release.version}`,
  });

  return {
    title: `What's New in ${release.packageName}`,
    subtitle: release.packageName,
    version: `v${release.version}`,
    scenes,
  };
}

// --- Helpers ---

function parsePatch(patch: string): {
  beforeLines: string[];
  afterLines: string[];
} {
  const lines = patch.split("\n");
  const beforeLines: string[] = [];
  const afterLines: string[] = [];

  for (const line of lines) {
    // Skip hunk headers
    if (line.startsWith("@@")) continue;
    if (line.startsWith("---") || line.startsWith("+++")) continue;

    if (line.startsWith("-")) {
      beforeLines.push(line);
    } else if (line.startsWith("+")) {
      afterLines.push(line);
    } else {
      // Context line - include in both
      beforeLines.push(line);
      afterLines.push(line);
    }
  }

  return { beforeLines, afterLines };
}

function categorizeChange(file: CommitFileChange): string[] {
  const tags: string[] = [];
  if (file.additions > 0 && file.deletions === 0) tags.push("new code");
  if (file.deletions > file.additions) tags.push("refactor");
  if (file.filename.includes("test") || file.filename.includes("spec"))
    tags.push("tests");
  if (file.filename.endsWith(".md")) tags.push("docs");
  return tags.length > 0 ? tags : ["modified"];
}

function generateCommitBullets(commit: CommitData): string[] {
  const bullets: string[] = [];
  const filesChanged = commit.files.length;
  const totalAdditions = commit.files.reduce((s, f) => s + f.additions, 0);
  const totalDeletions = commit.files.reduce((s, f) => s + f.deletions, 0);

  bullets.push(`${filesChanged} file${filesChanged === 1 ? "" : "s"} changed`);
  bullets.push(
    `${totalAdditions} insertion${totalAdditions === 1 ? "" : "s"}, ${totalDeletions} deletion${totalDeletions === 1 ? "" : "s"}`
  );

  // Add file names
  const fileNames = commit.files.map((f) => f.filename);
  if (fileNames.length <= 4) {
    bullets.push(`Files: ${fileNames.join(", ")}`);
  } else {
    bullets.push(
      `Files: ${fileNames.slice(0, 3).join(", ")} + ${fileNames.length - 3} more`
    );
  }

  return bullets;
}

function changeTypeToTag(type: string): string {
  switch (type) {
    case "feature":
      return "new feature";
    case "fix":
      return "bug fix";
    case "breaking":
      return "breaking change";
    case "refactor":
      return "refactor";
    default:
      return type;
  }
}
