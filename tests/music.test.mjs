import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bars, bits, breathGain, fingering, lesson } from "../web/src/music.ts";
test("七孔状态，重复触点和音域", () => {
  assert.equal(bits([0, 1, 2, 3, 3]), "1111000");
  assert.equal(bits([]), "0000000");
  assert.equal(fingering[bits([3])], undefined);
  assert.deepEqual(
    Object.values(fingering)
      .map((n) => n[1])
      .sort(),
    [65, 67, 69, 70, 72, 74, 75, 77, 79],
  );
});
test("三拍子与可演奏音符", () => {
  assert.equal(bars.length, 8);
  for (const b of bars)
    assert.equal(
      b.reduce((s, n) => s + n[1], 0),
      6,
    );
  for (const [i, n] of lesson.entries()) {
    if (n.name !== "0") assert.equal(fingering[n.code][0], n.name);
    if (n.tie) assert.equal(lesson[i - 1].code, n.code);
  }
});
test("麦克风门限迟滞", () => {
  assert.equal(breathGain(0.035, 0.04, false), 0);
  assert.ok(breathGain(0.035, 0.04, true) > 0);
  assert.equal(breathGain(0.02, 0.04, true), 0);
  assert.equal(breathGain(0.9, 0.04, false), 1);
});
test("十个采样的循环边界与音高标记", () => {
  const dir = "web/public/audio/hulusi/";
  const files = JSON.parse(readFileSync(dir + "manifest.json"));
  assert.equal(files.length, 10);
  for (const s of files) {
    const wav = readFileSync(dir + s.file);
    const rate = wav.readUInt32LE(24),
      start = Math.round(s.start * rate),
      end = Math.round(s.end * rate);
    assert.equal(44 + end * 2, wav.length);
    assert.ok(start > 0 && start < end);
    assert.equal(
      s.file,
      "midi-" + Math.round(69 + 12 * Math.log2(s.hz / 440)) + ".wav",
    );
    const delta = (i) =>
      wav.readInt16LE(44 + i * 2) - wav.readInt16LE(42 + i * 2);
    const wrap =
      wav.readInt16LE(44 + start * 2) - wav.readInt16LE(wav.length - 2);
    assert.equal(wrap, delta(start));
  }
});
