export const settings = {
  diameter: [44, 84, 60],
  gap: [48, 116, 86],
  spread: [0, 150, 64],
  dx: [-70, 70, 0],
  dy: [-100, 100, 0],
  slop: [0, 20, 9],
  radius: [22, 42, 30],
} as const;
export type Property = keyof typeof settings;
type Hole = { x: number; y: number; r: number };
export type Pad = { x: number; y: number; r: number };
export function defaults() {
  return {
    gap: 86,
    spread: 64,
    dx: 0,
    dy: 0,
    slop: 9,
    diameter: 60,
    holes: Array.from({ length: 7 }, (_, i) => ({
      x: i ? 0 : 0.16,
      y: i ? 0 : 0.23,
      r: 30,
    })),
  };
}
export type Layout = ReturnType<typeof defaults>;
const clamp = (a: number, v: number, b: number) => Math.min(b, Math.max(a, v));
export function restore(json: string, legacy: string) {
  const config = defaults();
  try {
    const data = json ? JSON.parse(json) : { holes: JSON.parse(legacy) };
    if (!Array.isArray(data.holes) || data.holes.length !== 7) return config;
    for (const key of [
      "gap",
      "spread",
      "dx",
      "dy",
      "slop",
      "diameter",
    ] as const) {
      const [min, max] = settings[key];
      if (Number.isFinite(data[key])) config[key] = clamp(min, data[key], max);
    }
    config.holes = data.holes.map((p: Hole, i: number) => {
      if (!p || ![p.x, p.y, p.r].every(Number.isFinite)) return config.holes[i];
      return {
        x: clamp(-1, p.x, 1),
        y: clamp(-1, p.y, 1),
        r: clamp(22, p.r, 42),
      };
    });
  } catch {
    return defaults();
  }
  return config;
}

// Keep the two hands slightly staggered. The anchors on the model stay unchanged.
export function pads(config: Layout, w: number, h: number): Pad[] {
  const radius = Math.max(...config.holes.map((p) => p.r));
  const wide = h < 340 && w >= 300;
  const rows = wide ? 3 : 6;
  const step = Math.min(
    config.gap,
    Math.max(0, (h - 2 * radius - 6) / (rows - 1)),
  );
  const range = ((rows - 1) * step) / 2;
  const cy = clamp(radius + range, h / 2 + config.dy, h - radius - range);
  const spread = wide
    ? Math.max(2 * radius + 14, config.spread)
    : config.spread;
  return config.holes.map(({ x, y, r }, i) => {
    const left =
      i === 0 ? 0 : w / 2 + config.dx + ((i <= 3 ? -1 : 1) * spread) / 2;
    const top = i === 0 ? 0 : cy + (((i - 1) % rows) - (rows - 1) / 2) * step;
    return {
      x: clamp(r, left + w * x, w - r),
      y: clamp(r, top + h * y, h - r),
      r,
    };
  });
}

export function hitTest(
  centers: Pad[],
  x: number,
  y: number,
  slop: number,
  previous = -1,
) {
  let best = -1,
    distance = Infinity;
  for (const [i, p] of centers.entries()) {
    const d = Math.hypot(x - p.x, y - p.y);
    const stick = i === previous ? Math.min(10, slop) : 0;
    if (d <= p.r + slop + stick && d - stick < distance) {
      best = i;
      distance = d - stick;
    }
  }
  return best;
}
