import assert from "node:assert/strict";
import { join } from "node:path";
import { chromium } from "playwright";
import config from "../checks.config.json" with { type: "json" };
import { confirmed } from "../content/facts.ts";
import { startExportServer } from "./check-server.mjs";
import { artifacts, chromePath } from "./check-tools.mjs";

const tel = `tel:${confirmed.phone.value.tel}`;
const dir = await artifacts("browser");
const executablePath = chromePath();
const server = await startExportServer();
let browser;

async function photos(page) {
  const paths = await page.locator("img").evaluateAll(async images => {
    // Screenshots must include lazy images below the initial viewport, too.
    for (const img of images) img.loading = "eager";
    await Promise.all(images.map(async img => {
      try { await img.decode(); } catch { throw Error(`Image failed to decode: ${img.currentSrc || img.src}`); }
      if (!img.naturalWidth || !img.naturalHeight) throw Error(`Empty image: ${img.currentSrc}`);
    }));
    return images.map(img => new URL(img.currentSrc).pathname);
  });
  assert.ok(paths.some(path => /\.(avif|webp|jpe?g|png)$/i.test(path)), "no raster photography rendered");
}

async function layout(page, width, reducedMotion) {
  const state = await page.evaluate(() => {
    const number = document.createRange();
    number.selectNodeContents(document.querySelector("header a[href^='tel:'] span"));
    const clipped = [...document.querySelectorAll("h1,h2,h3,button,input,textarea,nav a,a[href^='tel:']")]
      .filter(el => el.checkVisibility())
      .filter(el => {
        const { left, right, width } = el.getBoundingClientRect();
        return width > 0 && (left < -1 || right > innerWidth + 1);
      }).map(el => el.outerHTML.slice(0, 150));
    return {
      width: innerWidth, scroll: document.documentElement.scrollWidth, clipped,
      numberLines: number.getClientRects().length,
      reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
      smooth: getComputedStyle(document.documentElement).scrollBehavior === "smooth",
      animations: [...document.querySelectorAll("*")].filter(el => {
        const style = getComputedStyle(el);
        return style.animationName !== "none" && style.animationDuration.split(",").some(s => parseFloat(s) > 0.01);
      }).map(el => el.tagName + "." + el.className),
      palette: [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body).color],
    };
  });
  assert.equal(state.width, width, "layout viewport width");
  assert.equal(state.numberLines, 1, "header phone number must fit on one line");
  assert.ok(state.scroll <= width + 1, `document overflows: ${state.scroll} > ${width}`);
  assert.deepEqual(state.clipped, [], "controls or headings extend past the viewport");
  assert.equal(state.reduced, reducedMotion === "reduce");
  if (state.reduced) {
    assert.equal(state.smooth, false, "smooth scrolling under reduced motion");
    assert.deepEqual(state.animations, [], "nontrivial entry or looping animations under reduced motion");
  }
  return state.palette;
}

async function stickyCall(page) {
  for (const fraction of [0.35, 0.8]) {
    await page.evaluate(f => window.scrollTo({ top: document.documentElement.scrollHeight * f, behavior: "instant" }), fraction);
    await page.waitForFunction(href => {
      if (scrollY < innerHeight) return false;
      return [...document.querySelectorAll(`a[href="${href}"]`)].some(a => {
        const b = a.getBoundingClientRect();
        const onScreen = b.width >= 44 && b.height >= 44 && b.top >= 0 && b.bottom <= innerHeight;
        if (!onScreen || !a.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))) return false;
        for (let el = a; el; el = el.parentElement) {
          if (["fixed", "sticky"].includes(getComputedStyle(el).position)) return true;
        }
        return false;
      });
    }, tel, { timeout: 3000 }).catch(() => { throw Error(`No visible, unobstructed 44px sticky call target at scroll ${fraction}`); });
  }
}

async function enlargedHeader() {
  const page = await browser.newPage({ isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  try {
    const client = await page.context().newCDPSession(page);
    for (const viewport of config.viewports.filter(v => v.width <= 414)) {
      await page.setViewportSize(viewport);
      for (const standard of [20, 24, 32]) {
        await client.send("Page.setFontSizes", { fontSizes: { standard } });
        await page.goto(server.origin);
        await page.evaluate(() => document.fonts.ready);
        await stickyCall(page);
        const label = `${viewport.width}px, ${standard}px default font`;
        const header = page.locator("header.site-header");
        const call = header.locator(`a[href="${tel}"]`);
        assert.equal(await call.innerText(), confirmed.phone.value.display);
        assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), `${standard}px`);
        const bounds = await call.evaluate(el => {
          const text = document.createRange();
          text.selectNodeContents(el.querySelector("span"));
          const rects = [el.getBoundingClientRect(), ...text.getClientRects()];
          return { left: Math.min(...rects.map(r => r.left)), right: Math.max(...rects.map(r => r.right)) };
        });
        const brand = await header.locator(".brand").boundingBox();
        assert.ok(brand && brand.x >= 0 && brand.x + brand.width <= bounds.left, `header links overlap: ${label}`);
        assert.ok(bounds.right <= viewport.width + 1, `header call ends at ${bounds.right}px: ${label}`);
        if (viewport.width === 320 && standard === 32) await header.screenshot({ path: join(dir, "320-header-text-200.png") });
      }
    }
    console.log("PASS header reflow at 125%, 150% and 200% browser font sizes");
  } finally {
    await page.close();
  }
}

async function navigation(page) {
  const links = page.locator("header nav a[href^='#']:visible");
  const n = await links.count();
  assert.ok(n > 0, "no visible desktop section navigation");
  for (let i = 0; i < n; i++) {
    const link = links.nth(i);
    const hash = await link.getAttribute("href");
    await link.click();
    await page.waitForFunction(expected => {
      const target = document.getElementById(decodeURIComponent(expected.slice(1)));
      const box = target?.getBoundingClientRect();
      const link = [...document.querySelectorAll("header nav a")].find(a => a.hash === expected);
      const nav = link?.getBoundingClientRect();
      return location.hash === expected && box && box.bottom > 0 && box.top < innerHeight &&
        nav && link.contains(document.elementFromPoint(nav.x + nav.width / 2, nav.y + nav.height / 2));
    }, hash);
  }
}

async function form(page, guard, label) {
  const form = page.locator("form");
  const submit = form.getByRole("button", { name: /quote/i });
  const field = id => form.locator(`#${id}`);
  const values = { name: "Test Driver", phone: "12a", vehicle: "2016 Example Model", problem: "Test brake noise", when: "Tuesday" };
  await submit.scrollIntoViewIfNeeded();
  await page.waitForLoadState("networkidle");
  // From the first interaction until pagehide, block and record EVERY request,
  // including same-origin GETs, POSTs, fetch/beacon, navigations and popups.
  guard.formActive = true;
  await submit.click();
  await page.waitForFunction(() => document.querySelectorAll("form [aria-invalid=true]").length === 5);
  assert.equal(await page.locator(":focus").getAttribute("id"), "name", "focus the first invalid field");
  const invalid = form.locator("[aria-invalid=true]");
  for (const input of await invalid.all()) {
    const id = await input.getAttribute("aria-describedby");
    assert.ok(id && await page.locator(`[id="${id}"]`).isVisible(), "missing visible validation feedback");
  }
  for (const [id, value] of Object.entries(values)) await field(id).fill(value);
  await submit.click();
  assert.equal(await invalid.count(), 1, "bad phone must be the only remaining error");
  assert.equal(await field("phone").getAttribute("aria-invalid"), "true");
  assert.equal(await page.locator(":focus").getAttribute("id"), "phone", "focus the remaining error");
  await field("phone").fill("713-555-0100"); // intentionally leave the optional place empty
  await submit.click();
  const status = page.getByRole("status").filter({ hasText: /demo/i });
  await status.waitFor({ state: "visible" });
  assert.ok(await status.evaluate(el => el === document.activeElement), "focus the demo confirmation");
  assert.match(await status.innerText(), /not (delivered|sent)|does not send/i);
  assert.equal(await status.locator(`a[href="${tel}"]`).count(), 1);
  await page.screenshot({ path: join(dir, `${label}-form-confirmation.png`) });
  // Give debounced delivery attempts an observation window after confirmation.
  await page.waitForRequest(() => true, { timeout: 750 }).catch(e => {
    if (e.name !== "TimeoutError") throw e;
  });
  await page.goto("about:blank"); // captures any unload-time submissions
}

async function visit(viewport, colorScheme, reducedMotion) {
  const label = `${viewport.width}-${colorScheme}-${reducedMotion}`;
  const context = await browser.newContext({
    viewport, colorScheme, reducedMotion, locale: "en-US", timezoneId: "UTC",
    isMobile: viewport.width < 768, hasTouch: viewport.width <= 768,
    serviceWorkers: "block",
  });
  const guard = { formActive: false };
  const errors = [];
  await context.route("**/*", route => {
    const req = route.request();
    if (guard.formActive || new URL(req.url()).origin !== server.origin) {
      errors.push(`Unexpected ${req.method()} ${req.resourceType()} request: ${req.url()}`);
      return route.abort();
    }
    return route.continue();
  });
  await context.routeWebSocket("**/*", ws => { errors.push(`Unexpected WebSocket: ${ws.url()}`); ws.close(); });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on("pageerror", e => errors.push(`Browser exception: ${e.message}`));
  page.on("response", r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  try {
    assert.equal((await page.goto(server.origin)).status(), 200);
    await page.evaluate(() => document.fonts.ready);
    await photos(page);
    const palette = await layout(page, viewport.width, reducedMotion);
    assert.equal(await page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches), colorScheme === "dark");
    await page.screenshot({ path: join(dir, `${label}.png`), fullPage: true });
    if (viewport.width === 1440) {
      const photo = page.locator("#services img").first();
      await photo.hover();
      if (reducedMotion === "reduce") {
        assert.equal(await photo.evaluate(el => getComputedStyle(el).transform), "none");
      } else {
        await page.waitForFunction(() => getComputedStyle(document.querySelector("#services img")).transform !== "none");
      }
    }
    await stickyCall(page);
    if (viewport.width === 1440 && reducedMotion === "reduce") await navigation(page);
    if (viewport.width === 390 && reducedMotion === "reduce") await form(page, guard, label);
    assert.deepEqual(errors, [], "unexpected browser errors or traffic");
    console.log(`PASS browser ${label}`);
    return palette;
  } catch (error) {
    console.error(`FAIL browser ${label}`, errors);
    await page.screenshot({ path: join(dir, `${label}-failure.png`) }).catch(() => {});
    throw error;
  } finally {
    await context.close();
  }
}

try {
  browser = await chromium.launch({ executablePath });
  console.log(`Browser: ${browser.version()} (${executablePath})`);
  // Navigate directly, not through an SPA fallback, and confirm returning home works.
  const probe = await browser.newPage();
  assert.equal((await probe.goto(`${server.origin}/missing-demo-page`)).status(), 404);
  assert.match(await probe.locator("body").innerText(), /404|not found|could not be found/i);
  assert.equal((await probe.goto(server.origin)).status(), 200);
  assert.ok(await probe.getByRole("heading", { level: 1 }).isVisible());
  await probe.close();
  await enlargedHeader();
  for (const viewport of config.viewports) {
    const palettes = {};
    for (const color of config.colorSchemes) {
      palettes[color] = await visit(viewport, color, "no-preference");
      if (config.reducedMotionWidths.includes(viewport.width)) await visit(viewport, color, "reduce");
    }
    assert.notDeepEqual(palettes.dark, palettes.light, `No rendered color scheme change at ${viewport.width}px`);
  }
} finally {
  await browser?.close();
  await server.close();
}
