import { strict as assert } from "node:assert";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { preview } from "vite";

const config = JSON.parse(readFileSync("capacitor.config.json"));
const files = readdirSync(config.webDir, { recursive: true }).filter((file) =>
  statSync(join(config.webDir, file)).isFile(),
);
for (const root of ["android/app/src/main/assets", "ios/App/App"]) {
  const copy = JSON.parse(readFileSync(join(root, "capacitor.config.json")));
  assert.equal(copy.appId, config.appId);
  assert.ok(!copy.server?.url);
  for (const file of files) {
    const path = join(root, "public", file);
    assert.ok(existsSync(path), path);
    assert.ok(
      readFileSync(path).equals(readFileSync(join(config.webDir, file))),
      file,
    );
  }
  console.log(root, files.length, "files in sync");
}
const ios = readFileSync("ios/App/App/Info.plist", "utf8");
assert.doesNotMatch(ios, /NSMicrophoneUsageDescription/);
const icon = readFileSync(
  "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png",
);
assert.equal(icon.readUInt32BE(16), 1024);
assert.equal(icon[25], 2, "Expected RGB icon");
const manifest = readFileSync(
  "android/app/src/main/AndroidManifest.xml",
  "utf8",
);
assert.doesNotMatch(
  manifest,
  /RECORD_AUDIO|MODIFY_AUDIO_SETTINGS|hardware\.microphone/,
);
assert.match(manifest, /android\.permission\.VIBRATE/);
const instance = await preview({
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
});
try {
  process.env.TEST_URL = "http://127.0.0.1:4173";
  await import("./mobile.mjs");
} finally {
  await instance.close();
}
