import React from "react";
import { interpolate, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { fonts, theme } from "../theme";

type Clip = { clip: string; from: number; rate: number };

// The recording itself, with a slow push-in (never a dead still).
const Footage: React.FC<Clip & { dur: number }> = ({ clip, from, rate, dur }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const zoom = interpolate(frame, [0, dur], [1, 1.035], { easing: theme.ease.inOut, extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <OffthreadVideo src={staticFile(`clips/${clip}.mp4`)} startFrom={Math.round(from * fps)} playbackRate={rate} muted
      style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom})`, transformOrigin: "50% 40%" }} />
  );
};

const useFrameIn = (delay: number) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: theme.spring.smooth });
  const float = Math.sin(frame / 32) * 4; // idle breathing
  return { opacity: p, transform: `translateY(${interpolate(p, [0, 1], [60, 0]) + float}px) scale(${interpolate(p, [0, 1], [0.94, 1])})` };
};

// A clean browser window with the live address in its bar.
export const BrowserFrame: React.FC<Clip & { dur: number; delay?: number; style?: React.CSSProperties }> = ({ delay = 2, style, ...clip }) => {
  const { layout, colors } = theme;
  const h = (layout.frameW * 9) / 16;
  return (
    <div style={{ width: layout.frameW, borderRadius: 22, overflow: "hidden", background: colors.chrome,
      border: `1px solid ${colors.line}`, boxShadow: "0 50px 100px -30px rgba(0,0,0,0.7), 0 0 0 1px rgba(0,0,0,0.4)", ...useFrameIn(delay), ...style }}>
      <div style={{ height: layout.chromeH, display: "flex", alignItems: "center", gap: 9, padding: "0 18px" }}>
        {["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <span key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c, opacity: 0.85 }} />)}
        <div style={{ margin: "0 auto", padding: "6px 22px", borderRadius: 999, background: colors.urlPill, color: colors.textDim,
          fontFamily: fonts.body, fontSize: 16, letterSpacing: 0.2 }}>{theme.url}</div>
        <span style={{ width: 54 }} />
      </div>
      <div style={{ width: layout.frameW, height: h, overflow: "hidden", background: "#E6E9EA" }}><Footage {...clip} /></div>
    </div>
  );
};

// A phone with the mobile recording.
export const PhoneFrame: React.FC<Clip & { dur: number; delay?: number }> = ({ delay = 2, ...clip }) => {
  const screenH = 860, screenW = Math.round((screenH * 390) / 844);
  return (
    <div style={{ padding: 14, borderRadius: 62, background: "#0E161B", border: `2px solid ${theme.colors.line}`,
      boxShadow: "0 50px 100px -30px rgba(0,0,0,0.75), inset 0 0 0 2px rgba(255,255,255,0.04)", ...useFrameIn(delay) }}>
      <div style={{ position: "relative", width: screenW, height: screenH, borderRadius: 48, overflow: "hidden", background: "#E6E9EA" }}>
        <Footage {...clip} />
        <div style={{ position: "absolute", top: 12, left: "50%", width: 110, height: 30, marginLeft: -55, borderRadius: 20, background: "#0E161B" }} />
      </div>
    </div>
  );
};
