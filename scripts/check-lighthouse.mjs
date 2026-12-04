import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import config from "../checks.config.json" with { type: "json" };
import { startExportServer } from "./check-server.mjs";
import { artifacts, chromePath } from "./check-tools.mjs";

const dir = await artifacts("lighthouse");
const executable = chromePath();
const cli = fileURLToPath(new URL("../node_modules/lighthouse/cli/index.js", import.meta.url));
const server = await startExportServer();
const { runs, minimum, expectedFailedSeoAudit } = config.lighthouse;
const performanceScores = [];
const problems = [];
try {
  const head = await fetch(server.origin, { method: "HEAD", headers: { "Accept-Encoding": "br, gzip" } });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get("content-encoding"), "br");
  assert.match(head.headers.get("x-robots-tag") ?? "", /\bnoindex\b/i);
  for (let i = 1; i <= runs; i++) {
    const report = join(dir, `mobile-${i}.json`);
    const child = spawn(process.execPath, [
      cli, server.origin + "/", "--quiet", "--form-factor=mobile", "--throttling-method=simulate",
      `--only-categories=${Object.keys(minimum).join(",")}`,
      "--chrome-flags=--headless --disable-dev-shm-usage --no-sandbox",
      "--output=json", `--output-path=${report}`,
    ], { env: { ...process.env, CHROME_PATH: executable }, stdio: "inherit" });
    const [exit, signal] = await once(child, "exit");
    assert.equal(exit, 0, `Lighthouse ${i} failed (${signal || exit})`);
    const lhr = JSON.parse(await readFile(report, "utf8"));
    assert.ok(!lhr.runtimeError, lhr.runtimeError?.message);
    assert.equal(lhr.configSettings.formFactor, "mobile");
    assert.equal(lhr.configSettings.throttlingMethod, "simulate");
    assert.equal(lhr.finalDisplayedUrl, server.origin + "/");
    const scores = {};
    for (const [name, floor] of Object.entries(minimum)) {
      const { score, auditRefs } = lhr.categories[name];
      assert.equal(typeof score, "number", `${name} score missing`);
      scores[name] = Math.round(score * 100);
      if (name === "performance") performanceScores.push(scores[name]);
      else if (name === "seo") {
        const blocked = lhr.audits[expectedFailedSeoAudit];
        assert.equal(blocked?.score, 0, "expected the demo noindex to fail is-crawlable");
        assert.match(JSON.stringify(blocked.details), /\bnoindex\b/i, "SEO exception must be attributable to noindex");
        // Inspect every other weighted audit, NOT a relaxed category floor:
        // different numbers of N/A audits can change the raw SEO category score.
        for (const { id, weight } of auditRefs) {
          if (!weight || id === expectedFailedSeoAudit) continue;
          const audit = lhr.audits[id];
          if (audit?.scoreDisplayMode === "notApplicable") continue;
          if (typeof audit?.score !== "number" || audit.score * 100 < floor) {
            problems.push(`run ${i}: SEO ${id} (${audit?.scoreDisplayMode}: ${audit?.score})`);
          }
        }
      } else if (scores[name] < floor) {
        const failures = auditRefs.filter(({ id, weight }) => weight && lhr.audits[id].score !== null && lhr.audits[id].score < 1);
        problems.push(`run ${i}: ${name} ${scores[name]} < ${floor} (${failures.map(a => a.id).join(", ")})`);
      }
    }
    console.log(`Mobile run ${i}/${runs}: ${JSON.stringify(scores)} | LH ${lhr.lighthouseVersion}, ${lhr.environment.hostUserAgent}`);
  }
  const median = performanceScores.sort((a, b) => a - b)[Math.floor(runs / 2)];
  if (median < minimum.performance) problems.push(`median performance ${median} < ${minimum.performance}`);
  assert.deepEqual(problems, [], `Mobile audit gate failed; inspect ${dir}`);
  console.log(`PASS mobile: median performance ${median}; only intentional SEO noindex exempted`);
} finally {
  await server.close();
}
