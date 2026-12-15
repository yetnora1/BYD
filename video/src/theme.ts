// theme.ts: every color, easing, spring and layout number for the video lives here.
import { Easing } from "remotion";
import { loadFont as loadMichroma } from "@remotion/google-fonts/Michroma";
import { loadFont as loadOnest } from "@remotion/google-fonts/Onest";
import { loadFont as loadEthiopic } from "@remotion/google-fonts/NotoSansEthiopic";

export const fonts = {
  display: loadMichroma().fontFamily, // the site's wide automotive face
  body: loadOnest("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] }).fontFamily,
  ethiopic: loadEthiopic("normal", { weights: ["500", "600"], subsets: ["ethiopic"] }).fontFamily,
};

export const theme = {
  colors: {
    bg: "#0A1217",
    bgAlt: "#13212B",
    primary: "#5EEAD4", // THE hero color: one element per frame
    accent: "#1E40AF",
    text: "#F2F6F7",
    textDim: "#93A4AE",
    line: "rgba(255,255,255,0.10)",
    chrome: "#18252E",
    urlPill: "rgba(255,255,255,0.07)",
    glow: "rgba(94,234,212,0.45)",
  },
  ease: {
    out: Easing.bezier(0.16, 1, 0.3, 1), // entrances
    inOut: Easing.bezier(0.83, 0, 0.17, 1), // moves, slow zooms
    in: Easing.bezier(0.7, 0, 0.84, 0), // exits only
  },
  spring: {
    snappy: { damping: 14, stiffness: 160, mass: 0.6 },
    smooth: { damping: 20, stiffness: 90, mass: 1 },
    bouncy: { damping: 11, stiffness: 170, mass: 0.7 },
    transition: { damping: 200 },
  },
  timing: {
    transition: 18, // frames shared between two scenes
    exit: 10, // exits are faster than entrances
  },
  layout: {
    width: 1920,
    height: 1080,
    padX: 110,
    captionW: 400,
    frameW: 1260,
    frameRight: 96,
    chromeH: 46,
  },
  url: "yetnora1.github.io/BYD",
} as const;
