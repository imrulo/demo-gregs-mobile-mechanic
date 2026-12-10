import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const steps = [
  ["November Next lockfile check", npm, ["run", "check:next"]],
  ["Lint", npm, ["run", "lint"]],
  ["TypeScript", npm, ["run", "typecheck"]],
  ["Fresh static export", npm, ["run", "build"]],
  ["Export contracts", process.execPath, ["--test", "tests/export.test.mjs"]],
  ["Chat worker", process.execPath, ["--test", "tests/chat.test.mjs"]],
  ["Browser journeys", process.execPath, ["scripts/check-browser.mjs"]],
  ["Chat widget", process.execPath, ["scripts/check-chat.mjs"]],
  ["Mobile Lighthouse", process.execPath, ["scripts/check-lighthouse.mjs"]],
];
for (const [label, command, args] of steps) {
  console.log(`\n→ ${label}`);
  const result = spawnSync(command, args, {
    stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    shell: process.platform === "win32" && command === npm,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log("\nAll verification gates passed.");
