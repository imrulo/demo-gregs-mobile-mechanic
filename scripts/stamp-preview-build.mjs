import { readFileSync, writeFileSync } from "node:fs";

const root = process.argv[2] ?? ".cloudflare/output/v1/config.json";

if (process.env.CLOUDFLARE_PREVIEW_BUILD === "true") {
  const config = JSON.parse(readFileSync(root, "utf8"));
  config.buildContext = { ...config.buildContext, isPreview: true };
  writeFileSync(root, `${JSON.stringify(config)}\n`);
}
