import React from "react";
import { AbsoluteFill, Audio, interpolate, Sequence, staticFile, useVideoConfig } from "remotion";
import { springTiming, TransitionSeries } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { theme } from "./theme";
import { Bg, Grade, Grain, Vignette } from "./components/layers";
import { Intro, Outro, ShotScene } from "./scenes";
import { INTRO, OUTRO, SHOTS, shotFrames } from "./shots";

const T = theme.timing.transition;
const timing = springTiming({ config: theme.spring.transition, durationInFrames: T });

// Scene lengths in order, and where each one starts once transitions overlap them.
export const sceneFrames = [INTRO, ...SHOTS.map(shotFrames), OUTRO];
export const starts = sceneFrames.map((_, i) => sceneFrames.slice(0, i).reduce((a, d) => a + d - T, 0));
export const totalFrames = sceneFrames.reduce((a, d) => a + d, 0) - T * (sceneFrames.length - 1);

const Sfx: React.FC<{ at: number; src: string; volume: number }> = ({ at, src, volume }) => (
  <Sequence from={Math.max(0, at)} durationInFrames={45}><Audio src={staticFile(`sfx/${src}.wav`)} volume={volume} /></Sequence>
);

export const Walkthrough: React.FC = () => {
  const { durationInFrames, fps } = useVideoConfig();
  const music = (f: number) => interpolate(f, [0, fps, durationInFrames - 2 * fps, durationInFrames], [0, 0.55, 0.55, 0],
    { easing: theme.ease.inOut, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ backgroundColor: theme.colors.bg }}>
      <Bg />
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={INTRO}><Intro dur={INTRO} /></TransitionSeries.Sequence>
        {SHOTS.map((shot, i) => (
          <React.Fragment key={shot.clip}>
            <TransitionSeries.Transition presentation={i === 0 ? fade() : slide({ direction: "from-right" })} timing={timing} />
            <TransitionSeries.Sequence durationInFrames={shotFrames(shot)}><ShotScene shot={shot} index={i} dur={shotFrames(shot)} last={i === SHOTS.length - 1} /></TransitionSeries.Sequence>
          </React.Fragment>
        ))}
        <TransitionSeries.Transition presentation={fade()} timing={timing} />
        <TransitionSeries.Sequence durationInFrames={OUTRO}><Outro dur={OUTRO} /></TransitionSeries.Sequence>
      </TransitionSeries>
      <Grade />
      <Grain />
      <Vignette />

      <Audio src={staticFile("sfx/music.wav")} volume={music} />
      <Sfx at={4} src="hit" volume={0.75} />
      {starts.slice(1).map((s, i) => <Sfx key={`w${i}`} at={s - 3} src="whoosh" volume={0.45} />)}
      {starts.slice(1, -1).map((s, i) => <Sfx key={`c${i}`} at={s + 6} src="click" volume={0.4} />)}
      <Sfx at={starts[starts.length - 1] + 22} src="hit" volume={0.6} />
    </AbsoluteFill>
  );
};
