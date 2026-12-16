export const settings = {
  diameter: [44, 84, 60],
  gap: [0, 72, 26],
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
    gap: 26,
    gapUnit: "edge",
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
    // v2 stored center distance. Convert once without changing saved offsets.
    if (data.gapUnit !== "edge" && Number.isFinite(data.gap))
      data.gap -= Number.isFinite(data.diameter) ? data.diameter : 60;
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

export function spacing(config: Layout, w: number, h: number) {
  const front = config.holes.slice(1);
  const sum = (group: Hole[]) => group.reduce((total, p) => total + 2 * p.r, 0);
  const split = h < 340 || sum(front) + 6 > h;
  const columns = split ? [front.slice(0, 3), front.slice(3)] : [front];
  const free = h - 6 - Math.max(...columns.map(sum));
  const max = clamp(
    0,
    Math.floor(free / (columns[0].length - 1)),
    settings.gap[1],
  );
  return { split, max, gap: Math.min(config.gap, max) };
}
export function setGap(config: Layout, gap: number) {
  config.gap = clamp(0, gap, settings.gap[1]);
  // Re-space the front rows only. Keep the thumb and horizontal tuning.
  config.holes.slice(1).forEach((p) => (p.y = 0));
}

// Vertical spacing is measured between edges, including individually sized pads.
export function pads(config: Layout, w: number, h: number): Pad[] {
  const radius = Math.max(...config.holes.map((p) => p.r));
  const { split, gap } = spacing(config, w, h);
  const rows = split ? 3 : 6;
  const positions = [0];
  for (let start = 1; start <= 6; start += rows) {
    const group = config.holes.slice(start, start + rows);
    const height =
      group.reduce((sum, p) => sum + 2 * p.r, 0) + (rows - 1) * gap;
    let y = clamp(0, (h - height) / 2 + config.dy, h - height);
    for (const p of group) {
      positions.push(y + p.r);
      y += 2 * p.r + gap;
    }
  }
  const spread = split
    ? Math.max(2 * radius + 14, config.spread)
    : config.spread;
  return config.holes.map(({ x, y, r }, i) => {
    const left =
      i === 0 ? 0 : w / 2 + config.dx + ((i <= 3 ? -1 : 1) * spread) / 2;
    const top = positions[i];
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
