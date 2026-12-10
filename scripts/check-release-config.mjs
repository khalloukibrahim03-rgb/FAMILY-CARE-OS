import { existsSync, readFileSync } from "node:fs";
import { strict as assert } from "node:assert";

const eas = JSON.parse(readFileSync(new URL("../eas.json", import.meta.url), "utf8"));
const appConfig = readFileSync(new URL("../app.config.ts", import.meta.url), "utf8");

assert.ok(eas.build?.preview, "Missing EAS preview build profile");
assert.equal(eas.build.preview.distribution, "internal", "Preview profile must be internal");
assert.equal(eas.build.preview.android?.buildType, "apk", "Preview profile must produce an installable APK");
assert.ok(eas.build?.production, "Missing EAS production build profile");
assert.equal(eas.build.production.android?.buildType, "app-bundle", "Production Android profile must produce an AAB");

const requiredAssets = [
  "assets/icon.png",
  "assets/android-icon-foreground.png",
  "assets/android-icon-background.png",
  "assets/android-icon-monochrome.png",
  "assets/favicon.png",
];
for (const asset of requiredAssets) {
  assert.ok(existsSync(new URL(`../${asset}`, import.meta.url)), `Missing release asset: ${asset}`);
}

assert.match(appConfig, /bundleIdentifier:\s*"com\.familycareos\.app"/, "Missing iOS bundle identifier");
assert.match(appConfig, /package:\s*"com\.familycareos\.app"/, "Missing Android application ID");
assert.match(appConfig, /icon:\s*"\.\/assets\/icon\.png"/, "App icon path is not configured");
assert.match(appConfig, /favicon:\s*"\.\/assets\/favicon\.png"/, "Web favicon path is not configured");
assert.match(appConfig, /projectId:\s*["'][0-9a-f-]{36}["']/, "Missing linked EAS project ID");

console.log("Release configuration check passed (profiles, identifiers, EAS link, and required icon assets).");
