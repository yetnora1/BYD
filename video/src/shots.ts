// The walkthrough, in order. Each shot is a real recording of the live site (video/record.py).
export const FPS = 30;

export type Shot = {
  clip: string;
  length: number; // seconds, from ffprobe
  from: number; // seconds trimmed from the start
  rate: number; // playback speed
  title: string;
  body: string;
  phone?: boolean;
};

export const SHOTS: Shot[] = [
  { clip: "rail", length: 12.37, from: 0.3, rate: 1.45, title: "All 14 BYD models", body: "The full UK line-up, electric and plug-in hybrid, in one strip." },
  { clip: "paints", length: 11.27, from: 0.6, rate: 1.4, title: "Every real paint", body: "Pick a colour and the whole showroom takes it on." },
  { clip: "montage", length: 11.57, from: 0.2, rate: 1.3, title: "64 paints across 14 cars", body: "Real BYD studio photos of every model in every colour." },
  { clip: "angles", length: 11.87, from: 0.5, rate: 1.5, title: "Turn the car", body: "Drag to walk around it: front, side and rear." },
  { clip: "prices", length: 8.23, from: 0.2, rate: 1.2, title: "Prices in USD and ETB", body: "Every version and paint, priced in dollars and Ethiopian birr." },
  { clip: "cabin", length: 21.2, from: 0.3, rate: 1.65, title: "Step inside in 3D", body: "BYD's interior photos rebuilt with depth. Scroll from cockpit to boot." },
  { clip: "films", length: 10.47, from: 0.3, rate: 1.4, title: "BYD's own films", body: "Official footage of each model, then every interior feature." },
  { clip: "amharic", length: 5.77, from: 0.3, rate: 1.0, title: "English and አማርኛ", body: "The whole site switches to Amharic in one tap." },
  { clip: "order", length: 23.17, from: 0.4, rate: 1.9, title: "Order in a minute", body: "Send a request for the exact car you built. The seller gets it by email." },
  { clip: "mobile", length: 7.67, from: 0.3, rate: 1.15, phone: true, title: "Made for phones", body: "The same showroom, sized for one hand." },
];

export const shotFrames = (s: Shot) => Math.round(((s.length - s.from - 0.35) / s.rate) * FPS);
export const INTRO = 165;
export const OUTRO = 180;
