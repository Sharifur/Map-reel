# MapReel: animated route videos

A small Next.js app that turns a trip into an animated map video and exports it as MP4, entirely in the browser.

- **Start point** plus **multiple destinations**: search any city, rename it, reorder, remove
- **Two path styles**: *One trip* (A → B → C) or *From start* (A → B, A → C)
- **Travel modes**: Air ✈️, Train 🚆, Bus 🚌, Motorcycle 🏍️. The mode sets the moving icon; flights fly a higher, dashed arc
- **Animated icon**: pops in, turns to face its direction, bobs on the road, and a plane climbs with a drifting shadow. Pins drop with a bounce, city names pop up big and then shrink
- **Camera** zooms out on long routes and back in at each stop, then shows the whole trip at the end
- **Formats**: 9:16 (1080×1920), 16:9 (1920×1080), 1:1 (1080×1080), 30 fps
- **Export MP4**: rendered frame by frame on your computer (WebCodecs + Mediabunny), so there's no server and no watermark

## Run it

```bash
npm install      # also copies the map worker into /public
npm run dev      # http://localhost:3000
```

Production: `npm run build && npm start`, or deploy to Vercel as is.

Use a recent Chrome or Edge for export. Safari 17+ also works. Firefox can preview but may not be able to encode H.264.

## Services it uses (free, no API keys)

| What | Service | Change it in |
|---|---|---|
| Map tiles | [OpenFreeMap](https://openfreemap.org) (`liberty` style) | `NEXT_PUBLIC_MAP_STYLE` env var or `lib/mapSync.ts` |
| Place search | [Photon](https://photon.komoot.io) (OpenStreetMap) | `lib/geocode.ts` |

Photon's public server is for light use. For a public launch, host your own Photon or swap in a paid geocoder (MapTiler, Mapbox, Google Places). Any MapLibre style URL works for the map, e.g. MapTiler with your key:

```
NEXT_PUBLIC_MAP_STYLE=https://api.maptiler.com/maps/streets-v2/style.json?key=YOUR_KEY
```

The video includes a small "© OpenStreetMap contributors" credit, which the map data licence requires.

## How it works

```
app/page.tsx            loads the editor in the browser only
components/Editor.tsx   sidebar, settings, export dialog
components/MapStage.tsx map + overlay canvas, playback, export hook
components/PlaceSearch  city search box
lib/timeline.ts         turns stops into a timeline: camera moves, leg timings, label/pin timings
lib/geo.ts              Web Mercator maths, curved paths, camera fitting
lib/draw.ts             draws lines, pins, labels and the vehicle (same code for preview and export)
lib/exportVideo.ts      steps through every frame, waits for map tiles, encodes MP4
```

The map is only a background. The app sets its camera every frame, and draws everything else on a canvas on top using the same camera maths, so the preview and the exported video match exactly.

### Tweaks

- Timing of intro, stop pause and ending: constants at the top of `lib/timeline.ts`
- Icon, line and label sizes: `lib/draw.ts` (sizes are in `u`, where 1u = 1px on a 540px-wide frame)
- Icons: `lib/icons.ts` (Material Design Icons via `@mdi/js`). Swap in any 24×24 SVG path
- Default example trip: `EXAMPLE_START` / `EXAMPLE_DESTS` in `components/Editor.tsx`
