import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "parse5";
import { confirmed } from "../content/facts.ts";
import { unverified } from "../content/unverified.ts";
import config from "../checks.config.json" with { type: "json" };
import { startExportServer } from "../scripts/check-server.mjs";

const norm = value => value.replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
const attr = (node, name) => node.attrs?.find(a => a.name === name)?.value;
const text = node => node.nodeName === "#text" ? node.value :
  ["script", "style", "template"].includes(node.tagName) ? "" :
  (node.childNodes ?? []).map(text).join(" ");
function* elements(node) {
  if (node.tagName) yield node;
  for (const child of node.childNodes ?? []) yield* elements(child);
}
const all = (node, tag) => [...elements(node)].filter(el => el.tagName === tag);
const assertIncludes = (body, fact) => assert.ok(norm(body).includes(norm(fact)), `Missing confirmed text: ${fact}`);
const tokens = value => (value ?? "").toLowerCase().split(/[\s,]+/).filter(Boolean);

let server, home, body;
before(async () => {
  server = await startExportServer();
  home = parse(await (await fetch(server.origin)).text());
  body = text(all(home, "body")[0]);
});
after(() => server?.close());

test("the built site serves / and a genuine custom-or-framework 404 document", async () => {
  for (const [url, file, status] of [["/", "index.html", 200], ["/not-a-real-route/check", "404.html", 404]]) {
    const response = await fetch(server.origin + url);
    assert.equal(response.status, status);
    assert.match(response.headers.get("content-type"), /^text\/html/);
    assert.equal(await response.text(), await readFile(join(config.exportDir, file), "utf8"));
  }
  assert.notEqual(await readFile(join(config.exportDir, "404.html"), "utf8"),
    await readFile(join(config.exportDir, "index.html"), "utf8"));
});

test("the export preserves the wildcard noindex and security headers, including on 404", async () => {
  assert.equal(await readFile(join(config.exportDir, "_headers"), "utf8"), await readFile("public/_headers", "utf8"));
  for (const path of ["/", "/missing", "/_next/static/nested/unknown.js"]) {
    const { headers } = await fetch(server.origin + path, { method: "HEAD" });
    assert.deepEqual(tokens(headers.get("x-robots-tag")).sort(), ["nofollow", "noindex"]);
    assert.equal(headers.get("x-content-type-options"), "nosniff");
    assert.equal(headers.get("referrer-policy"), "strict-origin-when-cross-origin");
    assert.equal(headers.get("x-frame-options"), "DENY");
  }
  const robots = all(home, "meta").filter(el => attr(el, "name") === "robots")
    .flatMap(el => tokens(attr(el, "content")));
  assert.deepEqual([...new Set(robots)].sort(), ["nofollow", "noindex"], "home robots meta");
});

test("the measurement server serves both Brotli and gzip, not just compression headers", async () => {
  const html = await readFile(join(config.exportDir, "index.html"), "utf8");
  for (const [accept, expected] of [["br, gzip", "br"], ["br;q=0, gzip", "gzip"], ["identity", null]]) {
    const response = await fetch(server.origin, { headers: { "Accept-Encoding": accept } });
    assert.equal(response.headers.get("content-encoding"), expected);
    if (expected) assert.ok(Number(response.headers.get("content-length")) < Buffer.byteLength(html));
    assert.equal(await response.text(), html, "body must decompress successfully and match the build");
  }
});

test("rendered business details, credentials, hours, payments and every call match the confirmed record", () => {
  const { address: { value: address }, owner: { value: owner }, hours: { value: hours }, phone: { value: phone } } = confirmed;
  for (const value of [
    confirmed.name.value, phone.display, ...Object.values(address),
    hours.days, hours.opens, hours.closes, owner.certification, owner.degree,
    ...confirmed.payments.value,
  ]) assertIncludes(body, value);
  assertIncludes(body, owner.experience);
  const hrefs = all(home, "a").map(el => attr(el, "href") ?? "");
  const calls = hrefs.filter(href => /^tel:/i.test(href));
  assert.ok(calls.length, "missing click-to-call link");
  assert.deepEqual([...new Set(calls)], [`tel:${phone.tel}`]);
  assert.ok(!hrefs.some(href => /^mailto:/i.test(href)), "no confirmed email");
  assert.doesNotMatch(body, /\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i, "no confirmed email to display");
  for (const number of body.matchAll(/(?:\(\d{3}\)\s*|\b\d{3}[-. ])\d{3}[-. ]\d{4}\b/g)) {
    assert.equal(number[0].replace(/\D/g, ""), phone.display.replace(/\D/g, ""));
  }
  for (const value of [
    unverified.mechanicRankReviewCount.value.count, unverified.twuproRating.value.count, unverified.twuproRating.value.rating,
    ...unverified.directoryWriteupClaims.value,
  ]) assert.ok(!norm(body).includes(norm(String(value))), `Published unverified claim: ${value}`);
  assert.doesNotMatch(body, /\b\d[\d,]*\s+(?:google\s+)?reviews\b|\[verificar\]/i);
  assert.equal(body.includes("4.9"), false);
  assert.equal(body.includes("MechanicRank"), false);
  assert.equal(body.includes("mechanicrank.com"), false);
});

test("the service index has one real entry per confirmed service, no extras or missing labels", () => {
  const section = all(home, "section").find(el => attr(el, "id") === "services" || attr(el, "aria-labelledby") === "services-heading");
  assert.ok(section, "missing services section");
  const labels = all(section, "li").map(el => norm(text(all(el, "h3")[0] ?? el)));
  assert.deepEqual(labels.sort(), confirmed.services.value.map(norm).sort());
});

test("the hero, service index and three visit steps have local, dimensioned photography", async () => {
  const picture = all(home, "picture")[0];
  assert.ok(picture, "missing art-directed hero");
  const [hero] = all(picture, "img");
  assert.equal(attr(hero, "fetchpriority"), "high");
  assert.match(attr(hero, "src") ?? "", /hero-640\.webp$/);
  const sources = all(picture, "source");
  assert.ok(sources.length > 0, "missing a narrow hero crop");
  for (const source of sources) {
    assert.ok(attr(source, "media"), "missing hero art direction condition");
    const url = attr(source, "srcset");
    assert.match(url, /^\/photos\/[\w-]+\.webp$/);
    assert.equal((await fetch(server.origin + url, { method: "HEAD" })).status, 200);
  }
  const cards = ["services", "visit"].flatMap(id => {
    const section = all(home, "section").find(el => attr(el, "id") === id);
    const entries = all(section, "li");
    assert.equal(entries.length, id === "visit" ? 3 : confirmed.services.value.length);
    return entries.map(item => {
      const imgs = all(item, "img");
      assert.equal(imgs.length, 1, `missing photo for ${text(item)}`);
      assert.equal(attr(imgs[0], "loading"), "lazy");
      return imgs[0];
    });
  });
  for (const img of [hero, ...cards]) {
    assert.match(attr(img, "src"), /^\/photos\/[\w-]+\.webp$/);
    assert.ok(Number(attr(img, "width")) > 0 && Number(attr(img, "height")) > 0);
  }
  assert.equal(new Set(cards.map(img => attr(img, "src"))).size, cards.length);
});

test("review text, attribution, citation and date come from the same confirmed review", () => {
  const figures = all(home, "figure").filter(el => all(el, "blockquote").length);
  assert.equal(figures.length, confirmed.reviews.length);
  for (const review of confirmed.reviews) {
    const first = review.value.attribution.split(/\s+/)[0] ?? "";
    const figure = figures.find(el => norm(text(all(el, "figcaption")[0])).includes(norm(first)));
    assert.ok(figure, `Missing review from ${first}`);
    const quote = text(all(figure, "blockquote")[0]).trim().replace(/^[“"]|[”"]$/g, "");
    assert.equal(norm(quote), norm(review.value.quote));
    assert.equal(all(figure, "a").length, 0);
    assert.doesNotMatch(text(figure), /MechanicRank|mechanicrank/i);
    assert.ok(all(figure, "time").some(el => attr(el, "datetime") === review.date));
  }
});

test("the usage binding reuses the existing KV namespace", async () => {
  const source = await readFile("cloudflare.config.ts", "utf8");
  assert.match(source, /USAGE: bindings\.kv\(\{ id: "6913b84613ee4b77b7c9086ecad46b5a" \}\)/);
});

test("wrangler.jsonc cannot publish an assets-only Worker", async () => {
  for (const name of ["wrangler.jsonc", "wrangler.json", "wrangler.toml"]) {
    await assert.rejects(access(name), { code: "ENOENT" });
  }
});

test("the Cloudflare build output is the static export plus the chat worker", async () => {
  const worker = JSON.parse(await readFile(".cloudflare/output/v1/workers/default/worker.config.json", "utf8"));
  assert.equal(worker.name, "demo-gregs-mobile-mechanic");
  assert.deepEqual(worker.assets.runWorkerFirst, ["/api/chat"]);
  assert.equal(worker.env.AI.type, "ai");
  assert.equal(worker.env.USAGE.type, "kv");
  assert.equal(worker.routes, undefined);
  assert.equal(worker.domains, undefined);
  const bundle = await readFile(".cloudflare/output/v1/workers/default/bundle/chat.js", "utf8");
  assert.match(bundle, /@cf\/google\/gemma-4-26b-a4b-it/);
  assert.match(bundle, /In the real system, Greg would get this by text right away\./);
  assert.doesNotMatch(bundle, /EPA certification|over 30 years|after-hours surcharge/);
  const page = await readFile(".cloudflare/output/v1/workers/default/assets/index.html", "utf8");
  assert.match(page, /This is a demo built by rulo\.digital/);
  const widget = await readFile(".cloudflare/output/v1/workers/default/assets/chat/widget.js", "utf8");
  assert.match(widget, /"tel:" \+ tel/);
});

test("the chat notice is visible, the widget script is not preloaded, and the footer credits rulo.digital", () => {
  assert.match(body, /This is a demo built by rulo\.digital\. Your real assistant would be trained on your business and connected to your phone, texts and calendar\./);
  const scripts = all(home, "script");
  assert.equal(scripts.some(el => (attr(el, "src") ?? "").includes("/chat/widget.js")), false);
  assert.equal(all(home, "link").some(el => (attr(el, "href") ?? "").includes("/chat/widget.js")), false);
  const inline = scripts.filter(el => !attr(el, "src")).map(el => (el.childNodes ?? []).map(node => node.value ?? "").join("")).join("\n");
  assert.match(inline, /addEventListener\("load"/);
  assert.match(inline, /\/chat\/widget\.js/);
  const hrefs = all(home, "a").map(el => attr(el, "href"));
  assert.ok(hrefs.includes("https://rulo.digital"));
  assert.ok(hrefs.includes("https://wa.me/381631446514"));
  assert.equal(hrefs.includes("https://mechanicrank.com/m/gregs-mobile-mechanic/"), false);
  assert.equal(hrefs.some(href => href?.includes("gregs.demo.rulo.digital")), false);
});

test("links on the home and 404 pages resolve, including fragment IDs on linked HTML", async () => {
  const pages = new Map([["/", home]]);
  const missing = "/not-a-real-route/check";
  pages.set(missing, parse(await (await fetch(server.origin + missing)).text()));
  // Map iteration includes newly discovered HTML destinations.
  for (const [path, doc] of pages) {
    for (const a of all(doc, "a")) {
      const href = attr(a, "href");
      if (href === undefined) continue;
      const url = new URL(href, server.origin + path);
      if (url.origin !== server.origin) continue;
      let linked = pages.get(url.pathname);
      if (!linked) {
        const response = await fetch(url);
        assert.equal(response.status, 200, `${path} → ${href}`);
        if (!response.headers.get("content-type")?.startsWith("text/html")) continue;
        linked = parse(await response.text());
        pages.set(url.pathname, linked);
      }
      if (url.hash) {
        const id = decodeURIComponent(url.hash.slice(1));
        assert.ok(id.toLowerCase() === "top" || [...elements(linked)].some(el =>
          attr(el, "id") === id || (el.tagName === "a" && attr(el, "name") === id)),
        `${path} → ${href}: no fragment target`);
      }
    }
  }
});
