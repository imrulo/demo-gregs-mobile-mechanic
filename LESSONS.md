# Checking the static demo

Run from the repository root with Node 22.19+ (Node 22 LTS recommended).

```sh
npm ci
npx playwright install --no-shell chromium
node scripts/check-all.mjs
```

`npm run check` is equivalent. The command stops at the first failing layer: November Next lockfile check → ESLint → Next route types and TypeScript → fresh static build → Node export tests → chat worker tests → Playwright → chat widget → mobile Lighthouse. The build writes `.cloudflare/output` with the local Wrangler binary. The check does not start Next dev, deploy, or contact the mechanic. On Linux, if Chrome reports missing OS libraries, use `npx playwright install --with-deps --no-shell chromium` during machine setup.

`npm run check:next` checks every resolved copy of Next in `package-lock.json`, including nested copies. `npm run build` runs the same check before starting Next. Both require dev dependencies at build time (`npm ci --include=dev`). The guard is installed from `tools/next-lock-check-0.1.0.tgz` (SHA-256 `51359ac425884a3b5fc0536188a83e1a36895f556fd6d16ea2a19cd19cba4526`) and runs offline. A pass applies only to this lockfile and the November advisory; it does not cover the December advisory or verify the deployed version.

The browser and Lighthouse use the same executable. Playwright's pinned Chromium is preferred; a conventional system Chrome on Linux is a fallback. Set `CHROME_PATH` to select an installed executable explicitly. Compare scores using the same browser version (reported at run time), lockfile and machine, without other CPU-intensive jobs running.

## Recheck one layer
`npm test`, `npm run check:browser` and `npm run check:lighthouse` **read the existing `out/`**; run `npm run build` first if the UI or public assets changed. `npm run lint` and `npm run typecheck` do not require a static export.

- The export tests parse the HTML, not React's embedded state. They compare the service entries, review text and attribution, phone links, hours and credentials to `content/facts.ts`. The expected service count comes from the actual confirmed list. They also check the robots meta and exported `_headers`, the home/404 responses, internal links and fragment destinations.
- Playwright uses isolated browser contexts at 320, 375, 390, 414, 768 and 1440 px, in both color schemes. It also checks reduced motion at 390 and 1440 px. It decodes even lazy photos, checks viewport overflow and the sticky call after scrolling, and follows desktop navigation. Empty, invalid-phone and valid submissions exercise the actual controls. Form traffic is blocked and recorded from first interaction through leaving the page; any observed request fails the test, including same-origin delivery.
- A loopback-only server snapshots `out/`, applies its header rules, and serves the real `404.html` with a 404 status for missing paths. Text assets are precompressed, using Brotli or gzip according to the request. This measures a static export rather than development code or per-request compression time; it does not simulate CDN latency.
- Mobile Lighthouse uses its pinned mobile profile and simulated throttling. The median of three fresh performance runs must be 100. Accessibility and Best Practices must be 100 on every run. SEO must pass every applicable scored audit **except** `is-crawlable`, which must fail because of the intentional `noindex`. The raw SEO category score is retained, never rewritten to 100. Inspect the JSON for individual audit IDs and details.

## Evidence
The default evidence root is `/opt/cursor/artifacts`; override it with a writable directory on other machines:

```sh
ARTIFACT_DIR="$PWD/coverage/verification" node scripts/check-all.mjs
```

`browser/` contains full-page PNGs named by width, scheme and motion setting, plus form confirmations and a viewport image on a journey failure. `lighthouse/mobile-{1,2,3}.json` contains the unmodified reports. Use a fresh artifact directory to preserve an earlier run. The matrix and score thresholds live in `checks.config.json`.

## Regressions covered
- The header number wrapped on the narrowest phones even though the page had no horizontal overflow. The browser check measures the number's rendered line count at every width, including 320 px.
- A one-line check at the default font size missed the sticky phone link going offscreen with larger text. Playwright also checks the number and tap target after scrolling at 125%, 150% and 200% browser font sizes on all four phone widths.
- A link to photo credits can survive a redesign while the credits file disappears from the export. The link test follows the exported homepage’s same-origin destinations and requires a successful response.
- The demo chat has to keep answering when Workers AI is down, over the neuron cap, or too slow, and the widget script has to arrive after the page load event. `tests/chat.test.mjs` runs the ten conversations and the model guards. `scripts/check-chat.mjs` opens the panel at 320, 375, 390, 414, 768 and 1024 px. The export test rejects a preloaded `/chat/widget.js`.
- `cf deploy` runs `next build` and then reads `.cloudflare/output`. Next 16 is not a static site to that detector, so the export alone leaves the directory empty. `next build` writes the Worker bundle and `./out` before it exits. The export test requires that bundle, `/api/chat` first, the AI binding, and the built homepage.
- The Worker bundler keeps every statement in an imported file. Unconfirmed claims live in `content/unverified.ts`, which the worker does not import. The export test rejects those claims in the bundle.
- Workers AI reports fractional neurones. Treating that counter as invalid skipped the model and the script then forgot a name that was not the answer to its exact question. `tests/chat.test.mjs` calls the model when the stored value is `3.01` and asks for the phone after a name, year, place and symptom.
- A Git Workers Build running `npx wrangler deploy` replaced the chat Worker with static assets, so `/api/chat` returned 404. `wrangler.jsonc` is absent, and the export test rejects that file and the other classic Wrangler config names.
- `npx cf deploy` in Workers Builds tried to create KV namespace `demo-gregs-mobile-mechanic-usage` and stopped because that title already exists. The `USAGE` binding pins namespace `6913b84613ee4b77b7c9086ecad46b5a`, and the export test requires that id.
- Workers Paid bills Workers AI above 10,000 neurons a day. The chat reserves 250 neurons before a call and stops at 9,000 stored neurons. A conversation allows 20 visitor messages, and one address gets 5 conversations a day. Past any cap the script continues and still asks for the next missing detail. `tests/chat.test.mjs` covers the 21st message, the sixth conversation, and the 9,000 gate.
- The model asked again for a car, a place and a same-day visit that the visitor had already given, and a full thread past 20 messages returned HTTP 400. The server now keeps those fields itself, answers urgency first, and the 21st message is a 200 with the phone number. The closing call control uses a `tel:` link. `cf previews deploy` rejected the output because `wrangler build` ignored `CLOUDFLARE_PREVIEW_BUILD`. The Next exit hook now marks that output as a preview. `tests/preview-build.test.mjs` checks the mark. `tests/chat.test.mjs` covers the Mike thread, Pasadena, "can you come today?", and messages 22 and 23.
