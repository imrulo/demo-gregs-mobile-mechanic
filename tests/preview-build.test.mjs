import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const script = "scripts/stamp-preview-build.mjs";

function configFile() {
  const dir = mkdtempSync(join(tmpdir(), "preview-build-"));
  const file = join(dir, "config.json");
  writeFileSync(file, `${JSON.stringify({ buildContext: { isPreview: false } })}\n`);
  return file;
}

test("a preview build marks the Worker output as a preview", () => {
  const file = configFile();
  const result = spawnSync(process.execPath, [script, file], {
    env: { ...process.env, CLOUDFLARE_PREVIEW_BUILD: "true" },
  });
  assert.equal(result.status, 0);
  assert.equal(JSON.parse(readFileSync(file, "utf8")).buildContext.isPreview, true);
});

test("a production build leaves the Worker output unmarked", () => {
  const file = configFile();
  const result = spawnSync(process.execPath, [script, file], {
    env: { ...process.env, CLOUDFLARE_PREVIEW_BUILD: "false" },
  });
  assert.equal(result.status, 0);
  assert.equal(JSON.parse(readFileSync(file, "utf8")).buildContext.isPreview, false);
});
