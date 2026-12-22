import React from "react";
import { Composition } from "remotion";
import { MyComposition } from "./Composition";
import { estimateVideoDuration } from "../lib/video-meta";

const FPS = 30;

export const RemotionRoot = ({ videoData }) => {
  // One estimate for the whole app: the same length the player and the list show
  const durationInFrames = estimateVideoDuration(videoData) * FPS;

  return (
    <>
      <Composition
        id="MyComposition"
        component={MyComposition}
        durationInFrames={durationInFrames}
        fps={FPS}
        width={720}
        height={1280}
        defaultProps={{
          videoData: videoData || {},
        }}
      />
    </>
  );
};
