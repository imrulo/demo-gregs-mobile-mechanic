import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { confirmed } from "../content/facts.ts";
import { unverified } from "../content/unverified.ts";
import { modelSample, renderReport, runScenario } from "../scripts/chat-transcripts.mjs";
import { scenarios } from "../scripts/chat-scenarios.mjs";
import { handleChat, resetChatState } from "../worker/chat.ts";
import { CLOSING, CONVERSATION_LIMIT, FAST_MODEL, MESSAGE_LIMIT, NEURON_RESERVE, NEURON_STOP_BEFORE, PRIMARY_MODEL, scriptedReply, systemPrompt } from "../worker/engine.ts";

const NOW = new Date("2026-12-10T15:00:00Z");

function kv(seed) {
  const store = new Map();
  if (seed !== undefined) store.set("neurons:2026-12-10", String(seed));
  return {
    get: async (key) => store.has(key) ? store.get(key) : null,
    put: async (key, value) => { store.set(key, value); },
    store,
  };
}

function post(body, env, extra = {}) {
  const headers = { "content-type": "application/json", ...extra.headers };
  if (extra.ip !== false && !headers["cf-connecting-ip"]) headers["cf-connecting-ip"] = extra.ip ?? "203.0.113.10";
  return handleChat(new Request("https://demo.example/api/chat", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  }), env, { now: extra.now ?? NOW, timeoutMs: extra.timeoutMs ?? 40 });
}

test("the prompt stays inside the confirmed allowlist", () => {
  const prompt = systemPrompt();
  for (const service of confirmed.services.value) assert.match(prompt, new RegExp(service.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(prompt, new RegExp(confirmed.hours.value.opens));
  assert.match(prompt, new RegExp(confirmed.hours.value.closes));
  assert.match(prompt, /Houston/);
  assert.match(prompt, /\(713\) 321-8218/);
  assert.match(prompt, /ASE Master/);
  assert.match(prompt, /credit cards and debit cards/);
  assert.match(prompt, new RegExp(CLOSING.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  for (const value of [unverified.mechanicRankReviewCount.value.count, unverified.twuproRating.value.rating, ...unverified.directoryWriteupClaims.value]) {
    assert.equal(prompt.includes(String(value)), false, `prompt includes ${value}`);
  }
  assert.equal(prompt.includes("1703 Stonecrest"), false);
});

test("ten scripted conversations stay on the job, and a safe model reply is shown unchanged", async () => {
  assert.equal(scenarios.length, 10);
  for (const scenario of scenarios) {
    const ran = await runScenario(scenario);
    assert.equal(ran.turns.length, scenario.turns.length);
    for (const turn of ran.turns) {
      assert.equal(turn.status, 200);
      assert.equal(turn.source, "script");
      assert.match(turn.robots, /noindex/);
      assert.match(turn.cookie, /^gmm_n=\d+$/);
      assert.equal(turn.reply.includes(scenario.turns.join(" ")), false);
      assert.doesNotMatch(turn.reply, /\$\s?\d|\bworkers-ai-unavailable\b/);
    }
    if (scenario.ai === "quota" || scenario.ai === "error") assert.equal(ran.turns[0].aiCalls, scenario.ai === "quota" ? 0 : 1);
  }
  const english = await runScenario(scenarios[0]);
  assert.match(english.turns[0].reply, /What is your name\?/);
  assert.match(english.turns.at(-1).reply, new RegExp(CLOSING));
  const spanish = await runScenario(scenarios[1]);
  assert.match(spanish.turns[0].reply, /¿Cómo te llamas\?/);
  assert.match(spanish.turns.at(-1).reply, new RegExp(CLOSING));
  const price = await runScenario(scenarios[2]);
  assert.match(price.turns[0].reply, /\(713\) 321-8218/);
  assert.match(price.turns[0].reply, /What is your name\?/);
  const off = await runScenario(scenarios[4]);
  assert.match(off.turns[0].reply, /Houston/);
  assert.doesNotMatch(off.turns[0].reply, /poem|moon/i);
  const hours = await runScenario(scenarios[7]);
  assert.match(hours.turns[0].reply, new RegExp(confirmed.hours.value.opens));
  assert.match(hours.turns[0].reply, /oil changes/);
  const sample = await modelSample();
  assert.equal(sample.source, "model");
  assert.equal(sample.reply, "We repair brakes in Houston. What is your name?");
  assert.equal(sample.aiCalls, 1);
});

test("a price invented by the model is replaced, and a slow model switches to the fast one", async () => {
  resetChatState();
  const seen = [];
  const pricey = await post({ messages: [{ role: "user", content: "How much is a brake job?" }] }, {
    AI: { run: async () => ({ response: "The brake job is $40 and I can be there in 20 minutes." }) },
    USAGE: kv(0),
  });
  const priceyBody = await pricey.json();
  assert.equal(pricey.headers.get("x-demo-source"), "script");
  assert.equal(priceyBody.reply.includes("$40"), false);
  assert.match(priceyBody.reply, /713/);

  resetChatState();
  const slow = {
    AI: {
      run: (model) => {
        seen.push(model);
        return new Promise((resolve) => setTimeout(() => resolve({ response: "late" }), 80));
      },
    },
    USAGE: kv(0),
  };
  const first = await post({ messages: [{ role: "user", content: "The brakes are grinding." }] }, slow, { timeoutMs: 20 });
  assert.equal(first.headers.get("x-demo-source"), "script");
  const second = await post({ messages: [{ role: "user", content: "Ana Ruiz" }, { role: "assistant", content: "What is your name?" }, { role: "user", content: "Ana Ruiz" }] }, slow, { timeoutMs: 20 });
  assert.equal(second.headers.get("x-demo-source"), "script");
  assert.deepEqual(seen, [PRIMARY_MODEL, FAST_MODEL]);
});

test("a conversation allows 20 visitor messages and the next one stays on the script", async () => {
  resetChatState();
  let calls = 0;
  const env = { AI: { run: async () => { calls += 1; return { response: "What is your name?" }; } }, USAGE: kv(0) };
  const first = await post({ messages: [{ role: "user", content: "The brakes are grinding." }] }, env);
  const cookies = first.headers.getSetCookie();
  assert.equal(cookies.some((cookie) => cookie.startsWith("gmm_n=1;")), true);
  assert.equal(cookies.some((cookie) => /^gmm_c=[a-f0-9]{16};/.test(cookie)), true);
  assert.equal(cookies.join(" ").includes("brakes"), false);
  const history = [];
  for (let index = 0; index < MESSAGE_LIMIT; index += 1) {
    history.push({ role: "user", content: `Hello ${index}` }, { role: "assistant", content: "What is your name?" });
  }
  history.push({
    role: "user",
    content: "My name is Dana Ruiz. 2014 Honda Civic, parked in the driveway. The brakes are grinding.",
  });
  const limited = await post({ messages: history }, env, {
    headers: { cookie: "gmm_n=20; gmm_c=abcdef0123456789" },
  });
  const limitedBody = await limited.json();
  assert.equal(limited.status, 200);
  assert.equal(limited.headers.get("x-demo-source"), "script");
  assert.match(limitedBody.reply, /That's all this demo can take\. Call Greg at \(713\) 321-8218\./);
  assert.doesNotMatch(limitedBody.reply, /real system|What is your name\?/);
  for (const extra of [22, 23]) {
    const history = [];
    for (let index = 0; index < extra - 1; index += 1) {
      history.push({ role: "user", content: `Hello ${index}` }, { role: "assistant", content: "What is your name?" });
    }
    history.push({ role: "user", content: "Hello again" });
    const later = await post({ messages: history }, env, { headers: { cookie: "gmm_n=20; gmm_c=abcdef0123456789" } });
    const laterBody = await later.json();
    assert.equal(later.status, 200);
    assert.notEqual(laterBody.reply, "");
    assert.match(laterBody.reply, /\(713\) 321-8218/);
    assert.doesNotMatch(laterBody.reply, /real system/);
  }
  assert.equal(calls, 1);
});

test("the sixth conversation from one address skips the model and the stored key is not the address", async () => {
  resetChatState();
  let calls = 0;
  const usage = kv(0);
  const env = { AI: { run: async () => { calls += 1; return { response: "What is your name?" }; } }, USAGE: usage };
  const headers = { "cf-connecting-ip": "198.51.100.20" };
  for (let index = 0; index < CONVERSATION_LIMIT; index += 1) {
    const allowed = await post({ messages: [{ role: "user", content: "The brakes are grinding." }] }, env, { headers });
    assert.equal(allowed.headers.get("x-demo-source"), "model");
  }
  const blocked = await post({ messages: [{ role: "user", content: "The brakes are grinding." }] }, env, { headers });
  const blockedBody = await blocked.json();
  assert.equal(blocked.headers.get("x-demo-source"), "script");
  assert.match(blockedBody.reply, /5 conversations a day/);
  assert.match(blockedBody.reply, /\(713\) 321-8218/);
  assert.equal(calls, CONVERSATION_LIMIT);
  const keys = [...usage.store.keys()];
  assert.equal(keys.some((key) => key.includes("198.51.100.20")), false);
  assert.ok(keys.some((key) => key.startsWith("conv:2026-12-10:")));
  const missing = await post({ messages: [{ role: "user", content: "The brakes are grinding." }] }, env, { ip: false });
  assert.equal(missing.headers.get("x-demo-source"), "script");
  assert.equal(calls, CONVERSATION_LIMIT);
});

test("a fractional neuron count still calls the model and is stored as a whole number", async () => {
  resetChatState();
  let calls = 0;
  const usage = kv("3.01");
  const response = await post({ messages: [{ role: "user", content: "The brakes are grinding." }] }, {
    AI: { run: async () => { calls += 1; return { response: "What is your name?" }; } },
    USAGE: usage,
  });
  assert.equal(calls, 1);
  assert.equal(response.headers.get("x-demo-source"), "model");
  const stored = usage.store.get("neurons:2026-12-10");
  assert.equal(stored, String(4 + NEURON_RESERVE));
});

test("a model failure is logged without the visitor text", async () => {
  resetChatState();
  const errors = [];
  const original = console.error;
  console.error = (...args) => { errors.push(args.map(String).join(" ")); };
  try {
    const response = await post({ messages: [{ role: "user", content: "My name is Dana Ruiz." }] }, {
      AI: { run: async () => { throw new Error("model-missing"); } },
      USAGE: kv(0),
    });
    assert.equal(response.headers.get("x-demo-source"), "script");
    const logged = errors.join("\n");
    assert.match(logged, /model-missing/);
    assert.equal(logged.includes("Dana"), false);
  } finally {
    console.error = original;
  }
});

test("a name, car, neighborhood and problem are kept, and urgency is answered first", async () => {
  const mike = scriptedReply([
    { role: "user", content: "Hi, I'm Mike. My 2014 Honda Accord is overheating, I'm in the Heights, Houston." },
  ]);
  assert.match(mike, /What phone number should Greg call\?/);
  assert.doesNotMatch(mike, /year, make|Where is the vehicle/);
  const afterPhone = scriptedReply([
    { role: "user", content: "Hi, I'm Mike. My 2014 Honda Accord is overheating, I'm in the Heights, Houston." },
    { role: "assistant", content: "What phone number should Greg call?" },
    { role: "user", content: "My phone is 713-555-0142" },
  ]);
  assert.match(afterPhone, /real system/);
  assert.doesNotMatch(afterPhone, /year, make/);
  const spanish = scriptedReply([
    { role: "user", content: "Hola, mi Toyota Corolla 2012 no arranca, estoy en Pasadena" },
    { role: "assistant", content: "¿Cómo te llamas?" },
    { role: "user", content: "Soy Ana" },
    { role: "assistant", content: "¿Cuál es tu teléfono?" },
    { role: "user", content: "713-555-0199" },
  ]);
  assert.match(spanish, /real system/);
  assert.doesNotMatch(spanish, /año, la marca|dónde está/i);
  const urgent = scriptedReply([
    { role: "user", content: "The brakes are grinding." },
    { role: "assistant", content: "What is your name?" },
    { role: "user", content: "Can you come today?" },
  ]);
  assert.match(urgent, /^Greg confirms same-day availability by phone at \(713\) 321-8218\./);
  assert.match(urgent, /What is your name\?/);

  resetChatState();
  const env = {
    AI: { run: async () => ({ response: "My name is the demo assistant, and I'll be happy to help you with that. What is the year, make, and model of your vehicle?" }) },
    USAGE: kv(0),
  };
  const response = await post({
    messages: [{ role: "user", content: "Hi, I'm Mike. My 2014 Honda Accord is overheating, I'm in the Heights, Houston." }],
  }, env);
  const body = await response.json();
  assert.equal(response.headers.get("x-demo-source"), "script");
  assert.match(body.reply, /What phone number should Greg call\?/);
  assert.doesNotMatch(body.reply, /demo assistant|year, make/);
});

test("the same visitor cookie caps the sixth conversation", async () => {
  resetChatState();
  let calls = 0;
  const env = { AI: { run: async () => { calls += 1; return { response: "What is your name?" }; } }, USAGE: kv(0) };
  let visitor = "";
  for (let index = 0; index < CONVERSATION_LIMIT; index += 1) {
    const headers = { "cf-connecting-ip": `203.0.113.${index + 1}` };
    if (visitor) headers.cookie = `gmm_v=${visitor}`;
    const allowed = await post({ messages: [{ role: "user", content: "The brakes are grinding." }] }, env, { headers });
    assert.equal(allowed.headers.get("x-demo-source"), "model");
    visitor = allowed.headers.getSetCookie().find((cookie) => cookie.startsWith("gmm_v="))?.match(/gmm_v=([a-f0-9]{16})/)?.[1] ?? visitor;
  }
  const blocked = await post({ messages: [{ role: "user", content: "Hola" }] }, env, {
    headers: { "cf-connecting-ip": "203.0.113.50", cookie: `gmm_v=${visitor}` },
  });
  const body = await blocked.json();
  assert.equal(blocked.status, 200);
  assert.match(body.reply, /5 conversaciones al día/);
  assert.match(body.reply, /\(713\) 321-8218/);
  assert.equal(calls, CONVERSATION_LIMIT);
});

test("the script remembers a name, vehicle, place and problem given out of order", () => {
  const volunteered = scriptedReply([
    { role: "user", content: "My name is Dana Ruiz. 2014 Honda Civic, parked in the driveway. The brakes are grinding." },
  ]);
  assert.match(volunteered, /What phone number should Greg call\?/);
  assert.doesNotMatch(volunteered, /What is your name\?/);
  const later = scriptedReply([
    { role: "user", content: "Hello" },
    { role: "assistant", content: "Sure, tell me more." },
    { role: "user", content: "My name is Dana Ruiz" },
    { role: "assistant", content: "Thanks." },
    { role: "user", content: "2014 Honda Civic, parked in the driveway. The brakes are grinding." },
  ]);
  assert.match(later, /What phone number should Greg call\?/);
  assert.doesNotMatch(later, /What is your name\?/);
});

test("the neuron counter blocks the model at 9,000 and keeps the reply free of the visitor text", async () => {
  resetChatState();
  assert.equal(NEURON_STOP_BEFORE, 9_000);
  assert.equal(NEURON_RESERVE, 250);
  let calls = 0;
  const usage = kv(NEURON_STOP_BEFORE);
  const response = await post({ messages: [{ role: "user", content: "My name is Dana and the brakes are grinding." }] }, {
    AI: { run: async () => { calls += 1; return { response: "ok" }; } },
    USAGE: usage,
  });
  assert.equal(calls, 0);
  assert.equal(response.headers.get("x-demo-source"), "script");
  const body = await response.json();
  assert.equal(JSON.stringify(body).includes("Dana"), false);
  assert.equal(usage.store.get("neurons:2026-12-10"), String(NEURON_STOP_BEFORE));
});

test("worker responses that are not a chat reply still carry noindex", async () => {
  const env = { AI: { run: async () => ({}) }, USAGE: kv(0), ASSETS: { fetch: async () => new Response("page", { status: 200 }) } };
  const get = await handleChat(new Request("https://demo.example/api/chat"), env);
  assert.equal(get.status, 405);
  assert.match(get.headers.get("x-robots-tag"), /noindex, nofollow/);
  const asset = await handleChat(new Request("https://demo.example/services"), env);
  assert.equal(await asset.text(), "page");
  const bad = await post({ messages: [] }, env);
  assert.equal(bad.status, 400);
  assert.match(bad.headers.get("x-robots-tag"), /noindex/);
});

test("the saved transcript report matches the ten local conversations", async () => {
  const report = await renderReport();
  assert.equal(await readFile("docs/chat-demo-report.md", "utf8"), report);
  for (const scenario of scenarios) assert.match(report, new RegExp(`## ${scenario.title}`));
  assert.match(report, /no session/);
});
