import { mdiAirplane, mdiBusSide, mdiCar, mdiMotorbike, mdiTrainVariant } from "@mdi/js";
import type { Mode } from "./types";

/** 24x24 SVG paths (Material Design Icons, Apache 2.0). */
export const MODE_ICON: Record<Mode, string> = {
  air: mdiAirplane, // points up-right
  train: mdiTrainVariant, // front view
  bus: mdiBusSide, // side view, faces right
  car: mdiCar, // side view, faces right
  motorcycle: mdiMotorbike, // side view, faces right
};

const cache = new Map<string, Path2D>();

export function iconPath(d: string): Path2D {
  let p = cache.get(d);
  if (!p) {
    p = new Path2D(d);
    cache.set(d, p);
  }
  return p;
}
