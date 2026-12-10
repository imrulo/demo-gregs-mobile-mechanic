import assert from "node:assert/strict";
import { join } from "node:path";
import { chromium } from "playwright";
import { confirmed } from "../content/facts.ts";
import { handleChat, resetChatState } from "../worker/chat.ts";
import { startExportServer } from "./check-server.mjs";
import { artifacts, chromePath } from "./check-tools.mjs";

const widths = [320, 375, 390, 414, 768, 1024];
const notice = "This is a demo built by rulo.digital. Your real assistant would be trained on your business and connected to your phone, texts and calendar.";
const dir = await artifacts("browser");
const server = await startExportServer();
const browser = await chromium.launch({ executablePath: chromePath() });

function memoryKv() {
  const store = new Map();
  return {
    get: async (key) => store.get(key) ?? null,
    put: async (key, value) => { store.set(key, value); },
  };
}

try {
  for (const width of widths) {
    resetChatState();
    const context = await browser.newContext({
      viewport: { width, height: width >= 768 ? 1024 : 800 },
      colorScheme: width === 390 ? "dark" : "light",
      reducedMotion: "reduce",
      locale: "en-US",
      isMobile: width < 768,
      hasTouch: width < 768,
      serviceWorkers: "block",
    });
    const errors = [];
    await context.route("**/api/chat", async (route) => {
      const request = route.request();
      const response = await handleChat(new Request(request.url(), {
        method: "POST",
        headers: request.headers(),
        body: request.postData() ?? "",
      }), {
        AI: { run: async () => { throw new Error("workers-ai-unavailable"); } },
        USAGE: memoryKv(),
      });
      await route.fulfill({
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body: await response.text(),
      });
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    let loaded = false;
    page.on("load", () => { loaded = true; });
    const widgetRequest = page.waitForRequest((request) => request.url().includes("/chat/widget.js"));
    try {
      assert.equal((await page.goto(server.origin)).status(), 200);
      const request = await widgetRequest;
      assert.equal(loaded, true, "widget.js is requested after the load event");
      assert.equal(request.resourceType(), "script");
      const note = page.locator("#demo-chat-note");
      await note.waitFor({ state: "attached" });
      assert.equal((await note.innerText()).replace(/\s+/g, " ").trim(), notice);
      const noteBox = await note.boundingBox();
      assert.equal(noteBox, null);
      const open = page.getByRole("button", { name: "Ask about a visit" });
      await open.click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      assert.match(await dialog.innerText(), new RegExp(notice.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      const started = Date.now();
      await page.getByLabel("Message").fill("The brakes are grinding.");
      await page.getByRole("button", { name: "Send" }).click();
      await dialog.getByText("What is your name?").waitFor();
      assert.ok(Date.now() - started < 3000, "first reply took 3 seconds or more");
      const fit = await page.evaluate(() => ({
        width: innerWidth,
        scroll: document.documentElement.scrollWidth,
        panelTop: document.querySelector(".demo-chat-panel")?.getBoundingClientRect().top ?? 0,
      }));
      assert.equal(fit.width, width);
      assert.ok(fit.scroll <= width + 1, `chat overflows: ${fit.scroll} > ${width}`);
      assert.ok(fit.panelTop >= 0, "chat panel covers the top of the viewport");
      const call = page.locator("header a[href^='tel:']");
      const box = await call.boundingBox();
      assert.ok(box);
      const hit = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("a")?.getAttribute("href"), {
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      });
      assert.equal(hit, `tel:${confirmed.phone.value.tel}`);
      await page.screenshot({ path: join(dir, `chat-${width}.png`) });
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.equal(await open.evaluate((element) => element === document.activeElement), true);
      assert.deepEqual(errors, [], `console or page errors at ${width}px`);
      console.log(`PASS chat ${width}px`);
    } catch (error) {
      await page.screenshot({ path: join(dir, `chat-${width}-failure.png`) }).catch(() => {});
      console.error(`FAIL chat ${width}px`, errors);
      throw error;
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
