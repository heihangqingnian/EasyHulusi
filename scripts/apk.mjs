import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const env = { ...process.env };
if (
  !env.ANDROID_HOME &&
  !env.ANDROID_SDK_ROOT &&
  existsSync(".tmp/sdk/platforms/android-36")
) {
  env.ANDROID_HOME = resolve(".tmp/sdk");
}
if (!env.GRADLE_USER_HOME && existsSync(".tmp/gradle")) {
  env.GRADLE_USER_HOME = resolve(".tmp/gradle");
}
if (!env.ANDROID_USER_HOME && existsSync(".tmp/android-user")) {
  env.ANDROID_USER_HOME = resolve(".tmp/android-user");
}
const windows = process.platform === "win32";
const build = spawnSync(
  windows ? "cmd.exe" : "sh",
  windows
    ? [
        "/d", "/c", "gradlew.bat", ":app:assembleDebug",
        "--no-watch-fs", "--max-workers=1", "--no-daemon",
      ]
    : ["gradlew", ":app:assembleDebug"],
  { env, cwd: "android", stdio: "inherit" },
);
if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);
const apk = resolve("android/app/build/outputs/apk/debug/app-debug.apk");
if (!existsSync(apk)) throw new Error("未找到 APK");
console.log(apk);
