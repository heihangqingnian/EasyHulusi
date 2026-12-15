import test from "node:test";
import assert from "node:assert/strict";
import { defaults, hitTest, pads, restore } from "../web/src/layout.ts";

test("常用竖屏触区独立、均匀，覆盖到七个音孔", () => {
  for (const [w, h] of [
    [300, 310],
    [344, 435],
    [374, 546],
    [414, 615],
  ]) {
    const config = defaults();
    const result = pads(config, w, h);
    assert.equal(result.length, 7);
    for (const [i, p] of result.entries()) {
      assert.ok(p.x >= p.r && p.x <= w - p.r && p.y >= p.r && p.y <= h - p.r);
      assert.equal(hitTest(result, p.x, p.y, config.slop), i);
      if (i > 1 && !(h < 340 && i === 4))
        assert.ok(p.y - result[i - 1].y >= 48);
    }
  }
});
test("微移保留原孔，明显滑动可换孔，松开不锁孔", () => {
  const c = defaults();
  const points = pads(c, 374, 546);
  const { x, y } = points[1];
  assert.equal(hitTest(points, x + 42, y, c.slop), -1);
  assert.equal(hitTest(points, x + 42, y, c.slop, 1), 1);
  assert.equal(hitTest(points, x, points[2].y, c.slop, 1), 2);
  assert.equal(hitTest(points, 0, 0, c.slop, 1), -1);
});
test("历史偏移和单孔半径迁移，异常配置安全回退", () => {
  const config = defaults();
  config.holes[2] = { x: 0.1, y: 0.2, r: 27 };
  assert.deepEqual(restore("", JSON.stringify(config.holes)), config);
  assert.deepEqual(restore("{", ""), defaults());
  assert.deepEqual(
    restore(JSON.stringify({ ...config, gap: 10000 }), "").gap,
    116,
  );
});
