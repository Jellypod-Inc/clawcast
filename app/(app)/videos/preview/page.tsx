"use client";

import React, { useState } from "react";
import { Player } from "@remotion/player";
import { CodeVideo } from "@/video/compositions/CodeVideo/CodeVideo";
import { calculateDuration } from "@/video/compositions/CodeVideo/calculate-duration";
import { EXAMPLE_SCRIPT } from "@/video/lib/example-data";
import { VIDEO_CONFIG } from "@/video/lib/theme";
import type { VideoScript } from "@/video/types";

export default function VideoPreviewPage() {
  const [script] = useState<VideoScript>(EXAMPLE_SCRIPT);
  const duration = calculateDuration(script);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Video Preview</h1>
        <p className="text-muted-foreground mt-1">
          Preview auto-generated code videos from commits and releases.
        </p>
      </div>

      {/* Video Player */}
      <div className="rounded-xl border border-border overflow-hidden bg-black">
        <Player
          component={CodeVideo}
          inputProps={{ script }}
          durationInFrames={duration}
          compositionWidth={VIDEO_CONFIG.width}
          compositionHeight={VIDEO_CONFIG.height}
          fps={VIDEO_CONFIG.fps}
          style={{
            width: "100%",
            aspectRatio: "16/9",
          }}
          controls
          autoPlay={false}
          loop
        />
      </div>

      {/* Script info */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-lg border border-border p-4">
          <div className="text-sm text-muted-foreground">Duration</div>
          <div className="text-lg font-semibold">
            {(duration / VIDEO_CONFIG.fps).toFixed(1)}s
          </div>
        </div>
        <div className="rounded-lg border border-border p-4">
          <div className="text-sm text-muted-foreground">Scenes</div>
          <div className="text-lg font-semibold">{script.scenes.length}</div>
        </div>
        <div className="rounded-lg border border-border p-4">
          <div className="text-sm text-muted-foreground">Resolution</div>
          <div className="text-lg font-semibold">
            {VIDEO_CONFIG.width}x{VIDEO_CONFIG.height}
          </div>
        </div>
      </div>

      {/* Scene list */}
      <div>
        <h2 className="text-lg font-semibold mb-3">Scenes</h2>
        <div className="space-y-2">
          {script.scenes.map((scene, i) => (
            <div
              key={i}
              className="flex items-center justify-between rounded-lg border border-border p-3"
            >
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono text-muted-foreground w-6">
                  {i + 1}
                </span>
                <div>
                  <div className="font-medium text-sm">{scene.title}</div>
                  {scene.subtitle && (
                    <div className="text-xs text-muted-foreground">
                      {scene.subtitle}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground">
                  {scene.type}
                </span>
                <span className="text-xs text-muted-foreground">
                  {(scene.durationInFrames / VIDEO_CONFIG.fps).toFixed(1)}s
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
