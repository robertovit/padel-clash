/**
 * Minimal pinhole camera that maps court coordinates (metres) to SVG
 * coordinates. Court origin is the centre of the net; +y points toward the
 * camera (home half), +z is up. A real projection keeps lines, walls and
 * players consistent without a game engine.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
  /** Pixels per metre at this depth – used to size players and shadows. */
  scale: number;
}

export const COURT = {
  width: 10,
  length: 20,
  half: 10,
  serviceLine: 6.95,
  backWallHeight: 4,
  glassHeight: 3,
  sideGlassLength: 4,
  sideGlassStep: 2,
  netHeight: 0.88,
} as const;

export const VIEW = { width: 1000, height: 600 } as const;

const CAMERA = {
  position: { x: 0, y: 20, z: 8.5 },
  target: { x: 0, y: -1.2, z: 0 },
  focal: 960,
  /** Vertical screen position of the target point. */
  centerY: 254,
};

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const normalize = (v: Vec3): Vec3 => {
  const len = Math.hypot(v.x, v.y, v.z);
  return { x: v.x / len, y: v.y / len, z: v.z / len };
};

const forward = normalize(sub(CAMERA.target, CAMERA.position));
const right = normalize(cross({ x: 0, y: 0, z: 1 }, forward));
const up = cross(forward, right);

export function project(p: Vec3): ScreenPoint {
  const d = sub(p, CAMERA.position);
  const depth = dot(d, forward);
  const scale = CAMERA.focal / depth;
  return {
    x: VIEW.width / 2 + dot(d, right) * scale,
    y: CAMERA.centerY - dot(d, up) * scale,
    scale,
  };
}

/** SVG path through projected points. */
export function pathOf(points: readonly Vec3[], close = true): string {
  const d = points
    .map((p, i) => {
      const s = project(p);
      return `${i === 0 ? "M" : "L"}${s.x.toFixed(1)} ${s.y.toFixed(1)}`;
    })
    .join(" ");
  return close ? `${d} Z` : d;
}

export const v = (x: number, y: number, z = 0): Vec3 => ({ x, y, z });

/** World points of a ball flight: straight line in plan, parabola in height. */
export function arcPoints(from: Vec3, to: Vec3, apex: number, steps = 24): Vec3[] {
  const points: Vec3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    points.push({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
      z: from.z + (to.z - from.z) * t + 4 * apex * t * (1 - t),
    });
  }
  return points;
}

/** Ball flight between two court points as a projected parabola. */
export function arcPath(from: Vec3, to: Vec3, apex: number, steps = 24): string {
  return pathOf(arcPoints(from, to, apex, steps), false);
}
