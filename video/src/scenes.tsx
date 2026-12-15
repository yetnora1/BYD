import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { fonts, theme } from "./theme";
import { Entrance, useExit, WordReveal } from "./components/layers";
import { BrowserFrame, PhoneFrame } from "./components/frames";
import { Shot, SHOTS } from "./shots";

const { colors, layout } = theme;
const ETHIOPIC = /[ሀ-፿]/;

// Mixed English/Amharic titles: Ge'ez words get the Ethiopic face.
const Title: React.FC<{ text: string; delay: number }> = ({ text, delay }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", columnGap: 16, fontFamily: fonts.body, fontWeight: 700, fontSize: 64, lineHeight: 1.06, letterSpacing: -1.5, color: colors.text }}>
      {text.split(" ").map((w, i) => {
        const p = spring({ frame: frame - delay - i * 3, fps, config: theme.spring.snappy });
        return <span key={i} style={{ display: "inline-block", opacity: p, transform: `translateY(${interpolate(p, [0, 1], [30, 0])}px)`,
          fontFamily: ETHIOPIC.test(w) ? fonts.ethiopic : undefined, letterSpacing: ETHIOPIC.test(w) ? 0 : undefined }}>{w}</span>;
      })}
    </div>
  );
};

// Where we are in the walkthrough: ten steps, the current one lit.
const Progress: React.FC<{ index: number; delay: number }> = ({ index, delay }) => (
  <div style={{ display: "flex", gap: 10 }}>
    {SHOTS.map((_, i) => (
      <Entrance key={i} delay={delay + i * 2}>
        <div style={{ width: i === index ? 34 : 10, height: 10, borderRadius: 5, background: i === index ? colors.text : "rgba(255,255,255,0.22)" }} />
      </Entrance>
    ))}
  </div>
);

export const ShotScene: React.FC<{ shot: Shot; index: number; dur: number; last?: boolean }> = ({ shot, index, dur, last }) => {
  const exit = useExit(dur - theme.timing.transition);
  const media = { clip: shot.clip, from: shot.from, rate: shot.rate, dur };
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: layout.padX, top: 0, bottom: 0, width: layout.captionW, display: "flex", flexDirection: "column", justifyContent: "center", gap: 26, ...exit }}>
        <Entrance delay={4}>
          <div style={{ fontFamily: fonts.display, fontSize: 22, letterSpacing: 6, color: colors.primary }}>{String(index + 1).padStart(2, "0")}</div>
        </Entrance>
        <Title text={shot.title} delay={8} />
        <Entrance delay={16}>
          <div style={{ fontFamily: fonts.body, fontSize: 27, lineHeight: 1.45, color: colors.textDim }}>{shot.body}</div>
        </Entrance>
        <div style={{ marginTop: 34 }}><Progress index={index} delay={20} /></div>
      </div>
      <div style={{ position: "absolute", right: layout.frameRight, top: 0, bottom: 0, display: "flex", alignItems: "center",
        width: layout.frameW, justifyContent: "center", ...(last ? exit : {}) }}>
        {shot.phone ? <PhoneFrame {...media} /> : <BrowserFrame {...media} />}
      </div>
    </AbsoluteFill>
  );
};

// Hook: the claim on the left, the paint montage already playing on the right, inside 15 frames.
export const Intro: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const exit = useExit(dur - theme.timing.transition);
  const tilt = interpolate(frame, [0, dur], [-14, -8], { easing: theme.ease.inOut, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const chips = ["Real BYD photos", "USD + ETB prices", "3D cabin", "English · አማርኛ"];
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: layout.padX, top: 0, bottom: 0, width: 760, display: "flex", flexDirection: "column", justifyContent: "center", gap: 30, ...exit }}>
        <Entrance delay={2}><div style={{ fontFamily: fonts.display, fontSize: 24, letterSpacing: 12, color: colors.textDim }}>BYD SHOWROOM</div></Entrance>
        <WordReveal text="Every BYD. Every paint. One page." delay={8} per={4} gap={22}
          style={{ fontFamily: fonts.body, fontWeight: 700, fontSize: 104, lineHeight: 1.02, letterSpacing: -3, color: colors.text }} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 8 }}>
          {chips.map((c, i) => (
            <Entrance key={c} delay={36 + i * 5}>
              <div style={{ padding: "12px 22px", borderRadius: 999, border: `1px solid ${colors.line}`, background: "rgba(255,255,255,0.05)",
                color: colors.text, fontFamily: c.includes("አ") ? `${fonts.body}, ${fonts.ethiopic}` : fonts.body, fontSize: 24, fontWeight: 500 }}>{c}</div>
            </Entrance>
          ))}
        </div>
      </div>
      <div style={{ position: "absolute", right: -60, top: 0, bottom: 0, display: "flex", alignItems: "center", perspective: 1800, ...exit }}>
        <BrowserFrame clip="montage" from={3.2} rate={1.1} dur={dur} delay={0}
          style={{ width: 1000, transform: `rotateY(${tilt}deg) rotateX(4deg)` }} />
      </div>
    </AbsoluteFill>
  );
};

// Call to action: the live address, the one glowing element.
export const Outro: React.FC<{ dur: number }> = ({ dur }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const glow = spring({ frame: frame - 26, fps, config: theme.spring.smooth });
  const breathe = 1 + Math.sin(frame / 22) * 0.01;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", textAlign: "center" }}>
      <Entrance delay={4}><div style={{ fontFamily: fonts.display, fontSize: 24, letterSpacing: 12, color: colors.textDim }}>BYD SHOWROOM</div></Entrance>
      <WordReveal text="See it live" delay={10} per={4} gap={20}
        style={{ justifyContent: "center", marginTop: 26, fontFamily: fonts.body, fontWeight: 700, fontSize: 96, letterSpacing: -3, color: colors.text }} />
      <Entrance delay={24}>
        <div style={{ marginTop: 34, padding: "20px 44px", borderRadius: 999, border: `2px solid ${colors.primary}`, transform: `scale(${breathe})`,
          fontFamily: fonts.body, fontWeight: 600, fontSize: 52, color: colors.primary, letterSpacing: -0.5,
          boxShadow: `0 0 ${60 * glow}px ${colors.glow}, 0 0 ${120 * glow}px rgba(94,234,212,0.18)` }}>{theme.url}</div>
      </Entrance>
      <Entrance delay={38}>
        <div style={{ marginTop: 34, fontFamily: fonts.body, fontSize: 28, color: colors.textDim }}>
          14 models, 64 real paints, a 3D cabin, prices in USD and ETB, in English and <span style={{ fontFamily: fonts.ethiopic }}>አማርኛ</span>.
        </div>
      </Entrance>
      <Entrance delay={48}>
        <div style={{ marginTop: 14, fontFamily: fonts.body, fontSize: 22, color: "rgba(147,164,174,0.75)" }}>Built with React, three.js and depth AI, from BYD's own photos and films.</div>
      </Entrance>
    </AbsoluteFill>
  );
};
