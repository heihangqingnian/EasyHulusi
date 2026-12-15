// Rasterize the shared vector mark for the Capacitor platform assets.
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage();
  const svg = readFileSync("web/public/mark.svg", "utf8").replace(
    "<svg ",
    '<svg width="1024" height="1024" ',
  );
  const source =
    "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
  const cache = new Map();
  const files = [
    ...readdirSync("android/app/src/main/res", { recursive: true })
      .filter((f) => f.endsWith(".png"))
      .map((f) => join("android/app/src/main/res", f)),
    ...readdirSync("ios/App/App/Assets.xcassets", { recursive: true })
      .filter((f) => f.endsWith(".png"))
      .map((f) => join("ios/App/App/Assets.xcassets", f)),
  ];
  for (const file of files) {
    const header = readFileSync(file);
    const w = header.readUInt32BE(16),
      h = header.readUInt32BE(20);
    const transparent = file.includes("foreground") || file.includes("round");
    const size = Math.round(
      Math.min(w, h) *
        (file.includes("splash")
          ? 0.23
          : file.includes("foreground")
            ? 0.66
            : 0.86),
    );
    const key = [w, h, size, transparent].join("-");
    if (!cache.has(key)) {
      const png = await page.evaluate(
        async ({ w, h, size, source, transparent }) => {
          const image = new Image();
          image.src = source;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d", { alpha: transparent });
          ctx.fillStyle = "#092527";
          if (!transparent) ctx.fillRect(0, 0, w, h);
          else if (size > w * 0.75) {
            ctx.beginPath();
            ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.drawImage(image, (w - size) / 2, (h - size) / 2, size, size);
          return canvas.toDataURL().split(",")[1];
        },
        { w, h, size, source, transparent },
      );
      cache.set(key, Buffer.from(png, "base64"));
    }
    // Xcode requires an RGB App Store icon without an alpha channel.
    const bytes = cache.get(key);
    writeFileSync(
      file,
      file.includes("AppIcon.appiconset")
        ? execFileSync(
            "ffmpeg",
            [
              "-loglevel",
              "error",
              "-i",
              "pipe:0",
              "-pix_fmt",
              "rgb24",
              "-f",
              "image2pipe",
              "-c:v",
              "png",
              "pipe:1",
            ],
            { input: bytes },
          )
        : bytes,
    );
  }
  console.log(files.length + " icons and splash images");
} finally {
  await browser.close();
}
