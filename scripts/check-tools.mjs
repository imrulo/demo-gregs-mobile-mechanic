import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import config from "../checks.config.json" with { type: "json" };

export async function artifacts(group) {
  const dir = resolve(process.env.ARTIFACT_DIR || config.artifactsDir, group);
  await mkdir(dir, { recursive: true });
  console.log(`Evidence: ${dir}`);
  return dir;
}

export function chromePath() {
  const pinned = chromium.executablePath();
  const binary = process.env.CHROME_PATH || [pinned, "/usr/local/bin/google-chrome", "/usr/bin/google-chrome",
    "/usr/bin/chromium"].find(path => existsSync(path));
  if (!binary || !existsSync(binary)) throw Error('Run "npx playwright install --no-shell chromium" or set CHROME_PATH.');
  if (binary !== pinned) console.warn(`Using ${binary}; install Playwright's pinned Chromium for cross-machine comparisons.`);
  return binary;
}
