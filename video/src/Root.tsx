import React from "react";
import { Composition } from "remotion";
import { Walkthrough, totalFrames } from "./Walkthrough";
import { FPS } from "./shots";
import { theme } from "./theme";

export const Root: React.FC = () => (
  <Composition id="Walkthrough" component={Walkthrough} durationInFrames={totalFrames} fps={FPS}
    width={theme.layout.width} height={theme.layout.height} />
);
