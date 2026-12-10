import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./worker/chat.ts" with { type: "cf-worker" };

/**
 * Preview and production serve the same static export. The previous Wrangler
 * `previews` object was empty, so it did not change assets or bindings.
 */
export default defineConfig({
  worker: {
    name: "demo-gregs-mobile-mechanic",
    compatibilityDate: "2026-12-03",
    entrypoint,
    workersDev: true,
    assets: {
      notFoundHandling: "404-page",
      runWorkerFirst: ["/api/chat"],
    },
    env: {
      AI: bindings.ai(),
      USAGE: bindings.kv({ id: "6913b84613ee4b77b7c9086ecad46b5a" }),
    },
    observability: {
      enabled: true,
      logs: { enabled: true, invocationLogs: true },
    },
  },
});
