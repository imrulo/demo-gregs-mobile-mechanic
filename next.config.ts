import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { NextConfig } from "next";

const require = createRequire(import.meta.url);
const wranglerBin = join(dirname(require.resolve("wrangler/package.json")), "bin/wrangler.js");
const nextCliBuild =
  process.env.WRANGLER_CF_OUTPUT !== "skip" &&
  process.argv.includes("build") &&
  process.argv.some((arg) =>
    arg.endsWith("/node_modules/.bin/next") ||
    arg.endsWith("/next/dist/bin/next") ||
    arg.endsWith("\\node_modules\\.bin\\next") ||
    arg.endsWith("\\next\\dist\\bin\\next"),
  );

// cf runs `next build` and then reads `.cloudflare/output`.
if (nextCliBuild) {
  process.once("exit", (code) => {
    if (code !== 0) return;
    const result = spawnSync(
      process.execPath,
      [
        wranglerBin,
        "build",
        "--experimental-new-config",
        "--experimental-cf-build-output",
      ],
      {
        stdio: "inherit",
        env: { ...process.env, WRANGLER_CF_OUTPUT: "skip" },
      },
    );
    if ((result.status ?? 1) !== 0) {
      process.exitCode = result.status ?? 1;
      return;
    }
    const stamp = spawnSync(process.execPath, [join(process.cwd(), "scripts/stamp-preview-build.mjs")], {
      stdio: "inherit",
      env: process.env,
    });
    if ((stamp.status ?? 1) !== 0) process.exitCode = stamp.status ?? 1;
  });
}

const nextConfig: NextConfig = {
  output: "export",
  images: {
    unoptimized: true,
  },
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
