# demo-gregs-mobile-mechanic

Photo-led demo for Greg's Mobile Mechanic. Wrangler serves the static export as Cloudflare assets. The site stays `noindex, nofollow`; the quote form validates locally.

Requires Node 22.

```bash
npm run dev
npm run build
```

`npm run build` writes the export to `out/`. See [verification](LESSONS.md) for the responsive browser journeys and mobile Lighthouse budgets.

[Photography and replacements](docs/photography.md) lists the stand-in for every service, visit step and hero crop, its license, and what to photograph before replacing it with the client's work.
