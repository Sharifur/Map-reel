import type { Map as MlMap } from "maplibre-gl";
import { fromMerc, type Cam } from "./geo";

/**
 * Free vector map tiles from OpenFreeMap (no API key).
 * Point NEXT_PUBLIC_MAP_STYLE at any MapLibre style JSON to use another map.
 */
export const MAP_STYLE = process.env.NEXT_PUBLIC_MAP_STYLE || "https://tiles.openfreemap.org/styles/liberty";

/** Move the map to our camera. The overlay uses the same camera, so both line up. */
export function syncCamera(map: MlMap, cam: Cam) {
  const x = cam.x - Math.floor(cam.x);
  const [lng, lat] = fromMerc(x, cam.y);
  map.jumpTo({ center: [lng, lat], zoom: cam.z });
}

/** Resolve once the map has drawn the current camera with every tile loaded. */
export function waitForMap(map: MlMap, timeout = 8000): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      map.off("idle", finish);
      resolve();
    };
    const timer = setTimeout(finish, timeout);
    map.once("idle", finish);
    map.triggerRepaint();
  });
}

/** Hide shop/POI icons so the video stays clean. */
export function tidyStyle(map: MlMap) {
  try {
    map.setProjection({ type: "mercator" });
  } catch {
    /* older styles: already mercator */
  }
  for (const layer of map.getStyle().layers ?? []) {
    if (/poi|housenumber/i.test(layer.id)) {
      map.setLayoutProperty(layer.id, "visibility", "none");
    }
  }
}
