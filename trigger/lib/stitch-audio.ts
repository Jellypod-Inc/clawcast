import ffmpeg from "fluent-ffmpeg";
import { writeFile, mkdtemp, rm, readFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";

export async function stitchAudioSegments(
  segments: Buffer[]
): Promise<{ buffer: Buffer; durationSeconds: number }> {
  if (segments.length === 0) throw new Error("No audio segments to stitch");
  if (segments.length === 1) {
    const duration = await getAudioDuration(segments[0]);
    return { buffer: segments[0], durationSeconds: duration };
  }

  const tempDir = await mkdtemp(join(tmpdir(), "clawcast-"));

  try {
    // Write segments to temp files
    const segmentPaths: string[] = [];
    for (let i = 0; i < segments.length; i++) {
      const path = join(tempDir, `segment-${i}.mp3`);
      await writeFile(path, segments[i]);
      segmentPaths.push(path);
    }

    // Create concat file
    const concatPath = join(tempDir, "concat.txt");
    const concatContent = segmentPaths
      .map((p) => `file '${p}'`)
      .join("\n");
    await writeFile(concatPath, concatContent);

    // Stitch with FFmpeg
    const outputPath = join(tempDir, "output.mp3");

    await new Promise<void>((resolve, reject) => {
      ffmpeg()
        .input(concatPath)
        .inputOptions(["-f", "concat", "-safe", "0"])
        .outputOptions(["-ar", "44100", "-ac", "1", "-b:a", "128k"])
        .output(outputPath)
        .on("end", () => resolve())
        .on("error", reject)
        .run();
    });

    const outputBuffer = await readFile(outputPath);
    const duration = await getAudioDuration(outputBuffer, tempDir);

    return { buffer: outputBuffer, durationSeconds: duration };
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

async function getAudioDuration(
  audioBuffer: Buffer,
  existingTempDir?: string
): Promise<number> {
  const tempDir = existingTempDir ?? (await mkdtemp(join(tmpdir(), "clawcast-dur-")));
  const tempPath = join(tempDir, "probe.mp3");
  await writeFile(tempPath, audioBuffer);

  try {
    return await new Promise<number>((resolve, reject) => {
      ffmpeg.ffprobe(tempPath, (err, metadata) => {
        if (err) return reject(err);
        resolve(metadata.format.duration ?? 0);
      });
    });
  } finally {
    if (!existingTempDir) {
      await rm(tempDir, { recursive: true, force: true });
    }
  }
}
