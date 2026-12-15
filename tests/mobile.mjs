import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync(".tmp", { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") {
      console.log(m.text());
      errors.push(m.text());
    }
  });
  page.on("pageerror", (err) => {
    console.log(err);
    errors.push(String(err));
  });
  page.setDefaultTimeout(12000);
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest, ...args) {
      if (dest === this.context.destination) {
        window.meter = this.context.createAnalyser();
        connect.call(this, window.meter);
      }
      return connect.call(this, dest, ...args);
    };
  });
  await page.goto("http://127.0.0.1:5173");
  await page.waitForSelector("#enter:enabled");
  const shot = async (name) => {
    await page.waitForTimeout(900);
    await page.screenshot({ path: ".tmp/" + name + ".png" });
  };
  await shot("home");
  await page.getByText("簧片", { exact: true }).click();
  await shot("reed");
  await page.click("#close");
  await page.click("#enter");
  await shot("play");
  const holes = page.locator(".hole");
  const points = await holes.evaluateAll((nodes) =>
    nodes.map((n, id) => {
      const rect = n.getBoundingClientRect();
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, id };
    }),
  );
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touch("touchStart", points);
  await page.waitForTimeout(400);
  console.log(points, await page.locator("#note").innerText());
  assert.equal(await page.locator(".hole.on").count(), 7);
  const level = () =>
    page.evaluate(() => {
      const a = new Float32Array(2048);
      window.meter.getFloatTimeDomainData(a);
      return Math.max(...a);
    });
  assert.ok((await level()) > 0.001);
  await page.waitForTimeout(10000);
  assert.ok((await level()) > 0.001);
  await touch("touchEnd", []);
  await page.waitForTimeout(350);
  assert.equal(await page.locator(".hole.on").count(), 0);
  assert.ok((await level()) < 0.001);
  await page.click("#lesson");
  await shot("lesson");
  await touch("touchStart", points.slice(0, 4));
  await page.waitForTimeout(450);
  assert.match(await page.locator("#guide strong").innerText(), /^低音 6/);
  await touch("touchEnd", []);
  await page.waitForTimeout(90);
  await touch("touchStart", points.slice(0, 2));
  await page.waitForTimeout(450);
  assert.match(await page.locator("#guide strong").innerText(), /^低音 6/);
  await touch("touchCancel", []);
  await page.waitForTimeout(100);
  // Hold length in eighths. The long low 6 crosses one bar line.
  for (const [count, ticks] of [
    [6,1],[6,1],[4,1],[4,2],
    [4,1],[3,1],[3,1],[2,1],[2,2],
    [2,1],[3,1],[3,1],[4,1],[4,1],[6,1],
    [4,4],[3,1],[4,1],[6,12],[0,2],
    [6,2],[4,2],[2,2],[3,2],[4,2]
  ]) {
    if(count) await touch("touchStart", points.slice(0,count));
    await page.waitForTimeout(ticks*150+170);
    if(count) await touch("touchEnd", []);
    await page.waitForTimeout(90);
  }
  assert.match(await page.locator("#guide").innerText(), /已完成/);
  await page.click("#settings");
  await page.click("#calibrate");
  await touch("touchStart",[points[0]]);
  await touch("touchMove",[{...points[0],x:points[0].x+20}]);
  await touch("touchEnd",[]);
  await page.click("#save");
  await page.reload();
  await page.click("#enter:enabled");
  await page.waitForTimeout(850);
  const moved=await holes.first().boundingBox();
  assert.ok(Math.abs(moved.x+moved.width/2-points[0].x-20)<2);
  await page.click("#settings");
  await page.click("#calibrate");
  await page.click("#defaults");
  await page.click("#save");
  await page.click("#auto");
  await touch("touchStart", [points[0]]);
  await page.waitForTimeout(180);
  assert.ok((await level()) < .001);
  await page.keyboard.down("Shift");
  await page.waitForTimeout(200);
  assert.ok((await level()) > .001);
  await page.keyboard.up("Shift");
  await touch("touchEnd", []);
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await page.click("#settings");
  await page.click("#mic");
  await page.getByText(/麦克风不可用/).waitFor();
  assert.equal(await page.isChecked("#mic"), false);
  await page.click("#dismiss");
  await page.click("#back");
  for(const title of ["吹嘴","葫芦斗","主管","副管"]){
    await page.waitForTimeout(650);
    await page.locator(".pin").getByText(title,{exact:true}).or(page.locator(".pin",{hasText:title})).first().click();
    assert.equal(await page.locator("#panel h2").innerText(),title);
    await page.click("#close");
  }
  for (const [width, height] of [
    [360, 740],
    [430, 932],
  ]) {
    await page.setViewportSize({ width, height });
    await shot("home" + width);
    assert.ok(
      await page.evaluate(() => document.body.scrollHeight === innerHeight),
    );
  }
  assert.deepEqual(errors, []);
  console.log("mobile OK");
} finally {
  await browser.close();
}
