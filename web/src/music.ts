// Bits: rear, then the six front holes from mouthpiece to foot.
export const fingering: Record<string, [string, number]> = {
  "1111111": ["低音 5", 65],
  "1111110": ["低音 6", 67],
  "1111100": ["低音 7", 69],
  "1111000": ["1", 70],
  "1110000": ["2", 72],
  "1100000": ["3", 74],
  "1010000": ["4", 75],
  "1000000": ["5", 77],
  "0000000": ["6", 79],
};
export function bits(held: Iterable<number>) {
  const down = new Set(held);
  return Array.from({ length: 7 }, (_, i) => +down.has(i)).join("");
}
export const pitches = Object.keys(fingering).sort(
  (a, b) => fingering[b][1] - fingering[a][1],
);

// An explicit all-open key plays 6. With no input the instrument is silent.
export function playedCode(held: Iterable<number>, shortcut?: string) {
  if (shortcut) return shortcut;
  const holes = bits(held);
  return holes === "0000000" ? "" : holes;
}
// Most recently pressed key takes priority. Releasing it restores held keys.
export function shortcutCode(
  keys: Map<number, string>,
  id: number,
  next?: string,
) {
  if (keys.get(id) !== next) {
    keys.delete(id);
    if (next) keys.set(id, next);
  }
  let current: string | undefined;
  for (const value of keys.values()) current = value;
  return current;
}
export function performanceState(
  code: string,
  practice: boolean,
  target?: string,
) {
  const pitch = fingering[code];
  return {
    midi: practice || target === "" ? 0 : (pitch?.[1] ?? 0),
    matches: target !== undefined && target === code,
  };
}
// Dan Tang, bars 13–20, 3/4. Eighth-note units. 0 = rest, -6 = lower sixth.
export const bars = [
  [
    [1, 1],
    [-6, 1],
    [-6, 1],
    [1, 1],
    [1, 2],
  ],
  [
    [1, 1],
    [2, 1],
    [2, 1],
    [3, 1],
    [3, 2],
  ],
  [
    [3, 1],
    [2, 1],
    [2, 1],
    [1, 1],
    [1, 1],
    [-6, 1],
  ],
  [
    [1, 4],
    [2, 1],
    [1, 1],
  ],
  [[-6, 6]],
  [[-6, 6]],
  [
    [0, 2],
    [-6, 2],
    [1, 2],
  ],
  [
    [3, 2],
    [2, 2],
    [1, 2],
  ],
];
export const lesson = bars.flatMap((bar, i) =>
  bar.map(([n, ticks]) => {
    const name = n === -6 ? "低音 6" : String(n);
    return {
      bar: i + 1,
      name,
      ticks,
      code: Object.keys(fingering).find((k) => fingering[k][0] === name) ?? "",
      tie: i === 5 && n === -6,
    };
  }),
);
