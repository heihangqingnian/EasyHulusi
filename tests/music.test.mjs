import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  bars,
  bits,
  playedCode,
  shortcutCode,
  pitches,
  performanceState,
  fingering,
  lesson,
} from "../web/src/music.ts";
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
test("九个快捷音键按音高排列，直接给出对应孔码与音高", () => {
  assert.deepEqual(
    pitches.map((code) => fingering[code][1]),
    [79, 77, 75, 74, 72, 70, 69, 67, 65],
  );
  for (const code of pitches) {
    const key = playedCode([1, 4], code);
    assert.equal(key, code);
    assert.deepEqual(performanceState(key, false, code), {
      midi: fingering[code][1],
      matches: true,
    });
    assert.deepEqual(performanceState(key, true, code), {
      midi: 0,
      matches: true,
    });
  }
});
test("滑动换音、交替按键和取消后恢复指法", () => {
  const keys = new Map();
  assert.equal(shortcutCode(keys, 1, pitches[0]), pitches[0]);
  assert.equal(shortcutCode(keys, 1, pitches[5]), pitches[5]);
  assert.equal(shortcutCode(keys, 2, pitches[6]), pitches[6]);
  assert.equal(shortcutCode(keys, 1, pitches[5]), pitches[6]);
  assert.equal(shortcutCode(keys, 2), pitches[5]);
  assert.equal(playedCode([0, 1], shortcutCode(keys, 1)), "1100000");
  assert.equal(keys.size, 0);
});
test("松手与全开孔音不同，错误指法和休止都不会误推进", () => {
  assert.equal(playedCode([]), "");
  assert.equal(playedCode([-1]), "");
  assert.equal(performanceState(playedCode([]), false).midi, 0);
  assert.equal(performanceState(playedCode([], "0000000"), false).midi, 79);
  assert.equal(performanceState(playedCode([0]), false).midi, 77);
  assert.equal(performanceState(playedCode([0, 1]), false).midi, 74);
  assert.deepEqual(performanceState(playedCode([2]), false, "1110000"), {
    midi: 0,
    matches: false,
  });
  assert.equal(performanceState("0000000", false, "").matches, false);
  assert.equal(performanceState("", true, "").matches, true);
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
