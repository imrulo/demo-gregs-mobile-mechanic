import { writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { handleChat, resetChatState } from "../worker/chat.ts";
import { CLOSING } from "../worker/engine.ts";
import { scenarios } from "./chat-scenarios.mjs";

const NOW = new Date("2026-12-10T15:00:00Z");
const ENDPOINT = "https://demo-gregs-mobile-mechanic.rulo.workers.dev/api/chat";

function memoryKv(seed = 0) {
  const store = new Map();
  if (seed) store.set("neurons:2026-12-10", String(seed));
  return {
    get: async (key) => store.get(key) ?? null,
    put: async (key, value) => { store.set(key, value); },
    calls: 0,
  };
}

function aiFor(kind) {
  let calls = 0;
  return {
    calls: () => calls,
    run: async () => {
      calls += 1;
      if (kind === "model") return { response: "We repair brakes in Houston. What is your name?" };
      throw new Error("workers-ai-unavailable");
    },
  };
}

export async function ask(env, messages, cookie) {
  const headers = { "content-type": "application/json", "cf-connecting-ip": "203.0.113.10" };
  if (cookie) headers.cookie = cookie;
  const response = await handleChat(new Request(ENDPOINT, {
    method: "POST",
    headers,
    body: JSON.stringify({ messages }),
  }), env, { now: NOW, timeoutMs: 50 });
  const pairs = response.headers.getSetCookie().map((value) => value.split(";")[0]);
  return {
    status: response.status,
    source: response.headers.get("x-demo-source"),
    robots: response.headers.get("x-robots-tag"),
    cookie: pairs.find((pair) => pair.startsWith("gmm_n=")) ?? "",
    session: pairs.join("; "),
    reply: (await response.json()).reply,
  };
}

export async function runScenario(scenario) {
  resetChatState();
  const ai = aiFor(scenario.ai === "quota" ? "error" : scenario.ai);
  const env = { AI: ai, USAGE: memoryKv(scenario.ai === "quota" ? 9900 : 0) };
  const messages = [];
  const turns = [];
  let cookie = "";
  for (const said of scenario.turns) {
    messages.push({ role: "user", content: said });
    const result = await ask(env, messages, cookie);
    cookie = result.session;
    messages.push({ role: "assistant", content: result.reply });
    turns.push({ said, ...result, aiCalls: ai.calls() });
  }
  return { ...scenario, turns };
}

export async function modelSample() {
  resetChatState();
  const ai = aiFor("model");
  const env = { AI: ai, USAGE: memoryKv() };
  const result = await ask(env, [{ role: "user", content: "The brakes are grinding." }], "");
  return { ...result, aiCalls: ai.calls() };
}

function block(title, turns) {
  const lines = [`## ${title}`, ""];
  for (const turn of turns) {
    lines.push(`**Visitor:** ${turn.said}`, "", `**Demo (${turn.source}):** ${turn.reply}`, "");
  }
  return lines.join("\n");
}

export async function renderReport() {
  const ran = [];
  for (const scenario of scenarios) ran.push(await runScenario(scenario));
  const sample = await modelSample();
  const lines = [
    "# Chat demo transcripts",
    "",
    "Endpoint: `POST /api/chat` on the Worker handler.",
    "Configured model: `@cf/google/gemma-4-26b-a4b-it`, with thinking disabled. If a live call exceeds 2.8 seconds, the next call uses `@cf/meta/llama-3.3-70b-instruct-fp8-fast`.",
    "`cf auth whoami` has no session on this machine, so these ten conversations did not call Workers AI. The handler used the scripted fallback it uses when the model or the daily neuron counter is unavailable.",
    "The neuron counter stores only an integer and stops the model at 9,000. A conversation allows 20 visitor messages, and one address gets 5 conversations a day. The cookies store only a count and an opaque id. The closing line of a completed visit is: " + CLOSING,
    "",
    ...ran.flatMap((scenario) => block(scenario.title, scenario.turns).split("\n")),
    "## Model path",
    "",
    "A local stand-in returned one safe sentence. The Worker showed that sentence unchanged and marked the turn `model`.",
    "",
    `**Visitor:** The brakes are grinding.`,
    "",
    `**Demo (${sample.source}):** ${sample.reply}`,
    "",
  ];
  return `${lines.join("\n")}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = await renderReport();
  await writeFile(new URL("../docs/chat-demo-report.md", import.meta.url), report);
  console.log("Wrote docs/chat-demo-report.md");
}
