import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "../theme";

// Layer 1: slow-drifting color mesh, never a flat background.
export const Bg: React.FC = () => {
  const frame = useCurrentFrame();
  const d1 = Math.sin(frame / 55) * 60, d2 = Math.cos(frame / 70) * 48, d3 = Math.sin(frame / 90) * 40;
  const { colors } = theme;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(160deg, ${colors.bgAlt}, ${colors.bg} 55%)` }}>
      <div style={{ position: "absolute", width: 1300, height: 1300, borderRadius: "50%", top: -560, left: -380 + d1, filter: "blur(60px)",
        background: `radial-gradient(circle, ${colors.primary}26, transparent 62%)` }} />
      <div style={{ position: "absolute", width: 1100, height: 1100, borderRadius: "50%", bottom: -520, right: -300 - d2, filter: "blur(80px)",
        background: `radial-gradient(circle, ${colors.accent}40, transparent 65%)` }} />
      <div style={{ position: "absolute", width: 700, height: 700, borderRadius: "50%", top: 260 + d3, left: 760, filter: "blur(90px)",
        background: `radial-gradient(circle, ${colors.primary}12, transparent 70%)` }} />
    </AbsoluteFill>
  );
};

// Layer 4: color grade unifying recordings and graphics.
export const Grade: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    <AbsoluteFill style={{ backgroundColor: theme.colors.primary, mixBlendMode: "soft-light", opacity: 0.08 }} />
    <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0.12), transparent 26%, transparent 74%, rgba(0,0,0,0.22))" }} />
  </AbsoluteFill>
);

// Layer 5: procedural film grain and a vignette on top of everything.
export const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  const noise = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23n)' opacity='0.5'/%3E%3C/svg%3E")`;
  return <AbsoluteFill style={{ pointerEvents: "none", backgroundImage: noise, backgroundSize: "220px",
    backgroundPosition: `${(frame * 7) % 220}px ${(frame * 13) % 220}px`, opacity: 0.06, mixBlendMode: "overlay" }} />;
};

export const Vignette: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse at center, transparent 58%, rgba(0,0,0,0.32) 100%)" }} />
);

// Entrance: fade + rise + scale together, on a spring.
export const Entrance: React.FC<{ delay?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ delay = 0, children, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: theme.spring.smooth });
  return (
    <div style={{ opacity: p, transform: `translateY(${interpolate(p, [0, 1], [36, 0])}px) scale(${interpolate(p, [0, 1], [0.95, 1])})`, ...style }}>
      {children}
    </div>
  );
};

// Word-by-word reveal; pixel gaps, never em.
export const WordReveal: React.FC<{ text: string; delay?: number; per?: number; gap?: number; style?: React.CSSProperties }> = ({ text, delay = 0, per = 3, gap = 16, style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", columnGap: gap, ...style }}>
      {text.split(" ").map((word, i) => {
        const p = spring({ frame: frame - delay - i * per, fps, config: theme.spring.snappy });
        return (
          <span key={i} style={{ display: "inline-block", opacity: p, transform: `translateY(${interpolate(p, [0, 1], [28, 0])}px)` }}>{word}</span>
        );
      })}
    </div>
  );
};

// Fast exit for a scene's graphics: rise and fade over the last frames before the transition.
export const useExit = (end: number) => {
  const frame = useCurrentFrame();
  const range = [end - theme.timing.exit, end];
  const opts = { easing: theme.ease.in, extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
  return { opacity: interpolate(frame, range, [1, 0], opts), transform: `translateY(${interpolate(frame, range, [0, -36], opts)}px)` };
};
