export type Mode = "air" | "train" | "bus" | "car" | "motorcycle";

export const MODES: Mode[] = ["air", "train", "bus", "car", "motorcycle"];

export const MODE_LABEL: Record<Mode, string> = {
  air: "Air",
  train: "Train",
  bus: "Bus",
  car: "Car",
  motorcycle: "Motorcycle",
};

export interface Place {
  id: string;
  name: string;
  subtitle?: string;
  lng: number;
  lat: number;
}

export interface Destination extends Place {
  mode: Mode;
}

/** chain: A → B → C (one trip). hub: A → B, A → C (every route leaves the start). */
export type RouteLayout = "chain" | "hub";

export type AspectKey = "9:16" | "16:9" | "1:1";

export interface Settings {
  layout: RouteLayout;
  secondsPerLeg: number;
  /** Bus, car and motorcycle legs follow real roads instead of a straight curve. */
  followRoads: boolean;
  lineColor: string;
  aspect: AspectKey;
}

export interface AspectSpec {
  /** Reference layout size in CSS px. Preview and export both lay out at this size. */
  w: number;
  h: number;
  /** Output video size in pixels. */
  outW: number;
  outH: number;
  label: string;
}

export const ASPECTS: Record<AspectKey, AspectSpec> = {
  "9:16": { w: 540, h: 960, outW: 1080, outH: 1920, label: "Vertical" },
  "16:9": { w: 960, h: 540, outW: 1920, outH: 1080, label: "Landscape" },
  "1:1": { w: 720, h: 720, outW: 1080, outH: 1080, label: "Square" },
};

export const FPS = 30;

export const LINE_COLORS = ["#FF4D3D", "#FF8A00", "#2F6BFF", "#12B886", "#8B5CF6", "#151515"];
