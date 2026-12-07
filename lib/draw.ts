/**
 * Draws everything that sits on top of the map: route lines, pins, city labels,
 * the moving vehicle and the map credit. The same code draws the live preview and
 * every frame of the exported video, so what you see is what you export.
 */
import { clamp, lerp, partialPath, worldScale, type XY } from "./geo";
import { clamp01, easeOutBounce, easeOutCubic } from "./ease";
import { stopBig, type FrameState, type Timeline, type VehicleState } from "./timeline";
import { iconPath, MODE_ICON } from "./icons";

export const LABEL_FONT = '"Bebas Neue", "Arial Narrow", Impact, sans-serif';
const UI_FONT = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const INK = "#151515";

export interface DrawOptions {
  w: number;
  h: number;
  lineColor: string;
  /** Clear the canvas first (preview). Export draws on top of the map image instead. */
  clear?: boolean;
}

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  tl: Timeline | null,
  st: FrameState | null,
  T: number,
  o: DrawOptions,
) {
  if (o.clear !== false) ctx.clearRect(0, 0, o.w, o.h);
  const u = tl ? tl.u : Math.min(o.w, o.h) / 540;

  if (tl && st) {
    const cam = st.cam;
    const s = worldScale(cam.z);
    const proj = (p: XY, k: number): [number, number] => [
      (p[0] + k - cam.x) * s + o.w / 2,
      (p[1] - cam.y) * s + o.h / 2,
    ];
    // Pick the copy of the world nearest the camera (routes over the date line)
    const shift = (x: number) => Math.round(cam.x - x);

    tl.legs.forEach((leg, i) => {
      const p = st.progress[i];
      if (p <= 0.0005) return;
      const k = shift(leg.path.pts[0][0]);
      const pts = partialPath(leg.path, p).map((q) => proj(q, k));
      strokeRoute(ctx, pts, o.lineColor, u, leg.mode === "air");
    });

    for (const stop of tl.stops) {
      const since = T - stop.appear;
      if (since < 0) continue;
      const [x, y] = proj(stop.xy, shift(stop.xy[0]));
      drawPin(ctx, x, y, since, stop.isStart ? INK : o.lineColor, u);
    }

    const labels = tl.stops
      .filter((stop) => T >= stop.appear + 0.08)
      .map((stop) => ({ stop, big: stopBig(stop, T) }))
      .sort((a, b) => a.big - b.big);
    for (const { stop, big } of labels) {
      const [x, y] = proj(stop.xy, shift(stop.xy[0]));
      if (x < -20 * u || x > o.w + 20 * u || y < 0 || y > o.h + 60 * u) continue; // pin is off screen
      const fade = clamp01((T - stop.appear - 0.08) / 0.3);
      drawLabel(ctx, stop.name, x, y - 40 * u, big, fade, u, o.w);
    }

    const v = st.vehicle;
    if (v && v.scale > 0.01) {
      const [x, y] = proj(v.xy, shift(v.xy[0]));
      drawVehicle(ctx, x, y, v, T, o.lineColor, u);
    }
  }

  drawCredit(ctx, o.h, u);
}

function trace(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
}

function strokeRoute(ctx: CanvasRenderingContext2D, pts: [number, number][], color: string, u: number, dashed: boolean) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  trace(ctx, pts);

  // soft glow
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = color;
  ctx.lineWidth = 16 * u;
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (dashed) ctx.setLineDash([8 * u, 12 * u]);
  ctx.strokeStyle = "rgba(255,255,255,0.95)";
  ctx.lineWidth = dashed ? 8.5 * u : 9 * u;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 5.5 * u;
  ctx.stroke();
  ctx.restore();
}

function pinShape(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const cy = y - r * 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x - r * 0.35, y - r * 0.65, x - r, cy + r * 0.6, x - r, cy);
  ctx.arc(x, cy, r, Math.PI, 0, false);
  ctx.bezierCurveTo(x + r, cy + r * 0.6, x + r * 0.35, y - r * 0.65, x, y);
  ctx.closePath();
}

function drawPin(ctx: CanvasRenderingContext2D, x: number, y: number, since: number, color: string, u: number) {
  const drop = clamp01(since / 0.55);
  const yOff = -46 * u * (1 - easeOutBounce(drop));
  const r = 11 * u;
  ctx.save();

  // landing ripple
  if (since > 0.3 && since < 1.3) {
    const rr = (since - 0.3) / 1.0;
    ctx.globalAlpha = 0.55 * (1 - rr);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5 * u;
    ctx.beginPath();
    ctx.ellipse(x, y, 6 * u + 28 * u * easeOutCubic(rr), (6 * u + 28 * u * easeOutCubic(rr)) * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.globalAlpha = clamp01(since / 0.12);
  // ground shadow
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.ellipse(x, y, r * (0.35 + 0.35 * drop), r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  pinShape(ctx, x, y + yOff, r);
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowBlur = 6 * u;
  ctx.shadowOffsetY = 2 * u;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 2.5 * u;
  ctx.strokeStyle = "#fff";
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(x, y + yOff - r * 2, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLabel(
  ctx: CanvasRenderingContext2D,
  name: string,
  x: number,
  yBase: number,
  big: number,
  alpha: number,
  u: number,
  W: number,
) {
  const text = name.toUpperCase();
  const size = Math.max(1, lerp(19, 52, big) * u);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${size}px ${LABEL_FONT}`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${(size * 0.03).toFixed(2)}px`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const half = ctx.measureText(text).width / 2;
  const margin = 18 * u;
  const cx = half * 2 + margin * 2 > W ? W / 2 : clamp(x, margin + half, W - margin - half);
  const y = yBase - big * 6 * u;

  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  ctx.lineWidth = Math.max(3 * u, size * 0.17);
  ctx.strokeStyle = "rgba(21,21,21,0.94)";
  ctx.shadowColor = "rgba(0,0,0,0.3)";
  ctx.shadowBlur = 8 * u * big;
  ctx.shadowOffsetY = 3 * u * big;
  ctx.strokeText(text, cx, y);
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#fff";
  ctx.fillText(text, cx, y);
  ctx.restore();
}

function drawVehicle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  v: VehicleState,
  T: number,
  color: string,
  u: number,
) {
  const R = 23 * u * v.scale;
  if (R < 0.5) return;
  const [dx, dy] = v.dir;
  const lift = v.lift;
  const air = v.mode === "air";
  const grow = 1 + 0.3 * lift;
  const bob = air ? 0 : -Math.abs(Math.sin(T * Math.PI * 2.6)) * 2.4 * u * v.scale;
  const wobble = air ? 0 : Math.sin(T * Math.PI * 5.2) * 0.05;

  ctx.save();

  // pulse ring
  const ph = (T % 1.1) / 1.1;
  ctx.globalAlpha = 0.5 * (1 - ph) * Math.min(1, v.scale);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.arc(x, y + bob, R * grow * (1 + 0.85 * ph), 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // a plane's shadow drifts away from it as it climbs
  if (air && lift > 0.02) {
    const sx = x + 12 * u * lift;
    const sy = y + 20 * u * lift;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 1.1);
    g.addColorStop(0, `rgba(0,0,0,${0.26 * (1 - 0.45 * lift)})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, R * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(x, y + bob);
  ctx.scale(grow, grow);

  // badge
  ctx.shadowColor = "rgba(0,0,0,0.3)";
  ctx.shadowBlur = 10 * u;
  ctx.shadowOffsetY = 3 * u;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 3 * u;
  ctx.strokeStyle = color;
  ctx.stroke();

  // icon, turned to face the way it is going
  const icon = R * 1.22;
  if (air) {
    ctx.rotate(Math.atan2(dy, dx) + Math.PI / 4);
  } else if (v.mode === "train") {
    ctx.rotate(wobble * 0.6);
  } else {
    if (dx < 0) ctx.scale(-1, 1);
    // turn fully to the heading; mirror when heading left so wheels stay down
    ctx.rotate(Math.atan2(dy, Math.abs(dx)) + wobble);
  }
  ctx.scale(icon / 24, icon / 24);
  ctx.translate(-12, -12);
  ctx.fillStyle = color;
  ctx.fill(iconPath(MODE_ICON[v.mode]));
  ctx.restore();
}

function drawCredit(ctx: CanvasRenderingContext2D, h: number, u: number) {
  ctx.save();
  ctx.font = `500 ${Math.max(7, 9 * u)}px ${UI_FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const text = "© OpenStreetMap contributors · OpenFreeMap";
  ctx.lineJoin = "round";
  ctx.lineWidth = 2.5 * u;
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.strokeText(text, 10 * u, h - 10 * u);
  ctx.fillStyle = "rgba(21,21,21,0.6)";
  ctx.fillText(text, 10 * u, h - 10 * u);
  ctx.restore();
}
