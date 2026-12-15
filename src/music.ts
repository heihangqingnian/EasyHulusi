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
export function breathGain(rms: number, threshold: number, open: boolean) {
  return rms > threshold * (open ? 0.72 : 1) ? Math.min(1, 0.22 + rms * 3) : 0;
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
