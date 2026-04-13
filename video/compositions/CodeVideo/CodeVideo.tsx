import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { IntroScene } from "./scenes/IntroScene";
import { CodeScene } from "./scenes/CodeScene";
import { DiffScene } from "./scenes/DiffScene";
import { SummaryScene } from "./scenes/SummaryScene";
import type { CodeVideoProps } from "../../types";

export const CodeVideo: React.FC<CodeVideoProps> = ({ script }) => {
  // Calculate frame offsets for each scene
  let currentFrame = 0;
  const sceneOffsets = script.scenes.map((scene) => {
    const offset = currentFrame;
    currentFrame += scene.durationInFrames;
    return offset;
  });

  return (
    <AbsoluteFill>
      {script.scenes.map((scene, index) => {
        const SceneComponent = getSceneComponent(scene.type);
        return (
          <Sequence
            key={index}
            from={sceneOffsets[index]}
            durationInFrames={scene.durationInFrames}
            name={`${scene.type}: ${scene.title}`}
          >
            <SceneComponent scene={scene} script={script} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

function getSceneComponent(type: string) {
  switch (type) {
    case "intro":
      return IntroScene;
    case "code":
      return CodeScene;
    case "diff":
      return DiffScene;
    case "summary":
      return SummaryScene;
    default:
      return CodeScene;
  }
}
