import {
  acceptModelReply,
  type ChatMessage,
  FAST_MODEL,
  MESSAGE_LIMIT,
  MODEL_TIMEOUT_MS,
  NEURON_STOP_BEFORE,
  PRIMARY_MODEL,
  scriptedReply,
  systemPrompt,
} from "./engine.ts";

export type ChatEnv = {
  AI: {
    run: (model: string, input: unknown, options?: { returnRawResponse?: boolean }) => Promise<unknown>;
  };
  USAGE: {
    get: (key: string) => Promise<string | null>;
    put: (key: string, value: string) => Promise<void>;
  };
  ASSETS?: { fetch: (request: Request) => Promise<Response> };
};

export type ChatOptions = { now?: Date; timeoutMs?: number };

const ROBOTS: Record<string, string> = {
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Cache-Control": "no-store",
};

let activeModel = PRIMARY_MODEL;

export function resetChatState(): void {
  activeModel = PRIMARY_MODEL;
}

function dayKey(now: Date): string {
  return `neurons:${now.toISOString().slice(0, 10)}`;
}

function messageCount(cookie: string | null): number {
  const match = cookie?.match(/(?:^|;\s*)gmm_n=(\d+)/);
  const value = match ? Number(match[1]) : 0;
  return Number.isInteger(value) && value > 0 ? value : 0;
}

function parseMessages(value: unknown): ChatMessage[] | null {
  if (!value || typeof value !== "object" || !("messages" in value)) return null;
  const messages = (value as { messages?: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MESSAGE_LIMIT * 2) return null;
  const parsed: ChatMessage[] = [];
  for (const entry of messages) {
    if (!entry || typeof entry !== "object") return null;
    const role = (entry as { role?: unknown }).role;
    const content = (entry as { content?: unknown }).content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string") return null;
    const trimmed = content.trim();
    if (!trimmed || trimmed.length > 500) return null;
    parsed.push({ role, content: trimmed });
  }
  if (parsed[0]?.role !== "user" || parsed.at(-1)?.role !== "user") return null;
  for (let index = 1; index < parsed.length; index += 1) {
    if (parsed[index]?.role === parsed[index - 1]?.role) return null;
  }
  if (parsed.filter((message) => message.role === "user").length > MESSAGE_LIMIT) return null;
  return parsed;
}

function textFrom(payload: unknown): string {
  if (typeof payload === "string") return payload;
  if (!payload || typeof payload !== "object") return "";
  const record = payload as { response?: unknown; result?: { response?: unknown }; choices?: { message?: { content?: unknown } }[] };
  if (typeof record.response === "string") return record.response;
  if (typeof record.result?.response === "string") return record.result.response;
  const content = record.choices?.[0]?.message?.content;
  return typeof content === "string" ? content : "";
}

function neuronsFrom(headers: Headers): number {
  const value = Number(headers.get("cf-ai-neurons"));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function logChat(reason: string, detail: Record<string, string | number | boolean>): void {
  console.error(JSON.stringify({ source: "chat", reason, ...detail }));
}

function countedNeurons(raw: string): number | null {
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) return null;
  return Math.ceil(value);
}

async function readModel(result: unknown): Promise<{ text: string; neurons: number }> {
  if (result instanceof Response) {
    const neurons = neuronsFrom(result.headers);
    const payload = await result.json().catch(() => null);
    return { text: textFrom(payload), neurons };
  }
  return { text: textFrom(result), neurons: 0 };
}

function replyResponse(reply: string, source: "model" | "script", count: number, secure: boolean, status = 200): Response {
  const headers = new Headers(ROBOTS);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("x-demo-source", source);
  headers.set("set-cookie", `gmm_n=${count}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400${secure ? "; Secure" : ""}`);
  return new Response(JSON.stringify({ reply }), { status, headers });
}

function emptyResponse(status: number): Response {
  return new Response(JSON.stringify({ reply: "" }), {
    status,
    headers: { ...ROBOTS, "content-type": "application/json; charset=utf-8", allow: "POST" },
  });
}

async function storedNeurons(env: ChatEnv, key: string): Promise<number | null> {
  try {
    const raw = await env.USAGE.get(key);
    if (raw === null) return 0;
    const value = countedNeurons(raw);
    if (value === null) {
      logChat("neuron-counter", { raw });
      return null;
    }
    return value;
  } catch (error) {
    logChat("neuron-read", { message: error instanceof Error ? error.message : "unknown" });
    return null;
  }
}

async function rememberNeurons(env: ChatEnv, key: string, used: number, spent: number): Promise<void> {
  try {
    await env.USAGE.put(key, String(Math.ceil(used + spent)));
  } catch (error) {
    logChat("neuron-write", { message: error instanceof Error ? error.message : "unknown" });
  }
}

async function modelReply(env: ChatEnv, messages: ChatMessage[], timeoutMs: number, key: string, used: number): Promise<{ text: string; neurons: number } | null> {
  let settled = false;
  const model = activeModel;
  const run = env.AI.run(model, {
    messages: [{ role: "system", content: systemPrompt() }, ...messages],
    max_tokens: 180,
    temperature: 0.2,
    chat_template_kwargs: { enable_thinking: false },
  }, { returnRawResponse: true }).then(
    (result) => {
      settled = true;
      return readModel(result);
    },
    (error: unknown) => {
      settled = true;
      logChat("ai-run", { model, message: error instanceof Error ? error.message : "unknown" });
      return null;
    },
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  const outcome = await Promise.race([run, timeout]);
  if (timer) clearTimeout(timer);
  if (!settled) {
    logChat("ai-timeout", { model, timeoutMs });
    if (activeModel === PRIMARY_MODEL) activeModel = FAST_MODEL;
    await rememberNeurons(env, key, used, 50);
    void run.then(() => undefined, () => undefined);
    return null;
  }
  if (!outcome) return null;
  const text = acceptModelReply(outcome.text);
  if (!text) {
    logChat("ai-reply", { model, empty: outcome.text.trim().length === 0 });
    return null;
  }
  await rememberNeurons(env, key, used, outcome.neurons > 0 ? outcome.neurons : 40);
  return { text, neurons: outcome.neurons };
}

export async function handleChat(request: Request, env: ChatEnv, options: ChatOptions = {}): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname !== "/api/chat") {
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("Not found", { status: 404, headers: ROBOTS });
  }
  if (request.method !== "POST") return emptyResponse(405);
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return emptyResponse(403);

  const raw = await request.text();
  if (raw.length > 12_000) return emptyResponse(400);
  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) return emptyResponse(400);
  let parsed: ChatMessage[] | null = null;
  try {
    parsed = parseMessages(JSON.parse(raw));
  } catch {
    parsed = null;
  }
  if (!parsed) return emptyResponse(400);

  const secure = url.protocol === "https:";
  const users = parsed.filter((message) => message.role === "user").length;
  const count = Math.max(messageCount(request.headers.get("cookie")) + 1, users);
  if (count > MESSAGE_LIMIT) {
    return replyResponse(scriptedReply(parsed, "limit"), "script", MESSAGE_LIMIT, secure);
  }

  const now = options.now ?? new Date();
  const key = dayKey(now);
  const used = await storedNeurons(env, key);
  if (used === null || used >= NEURON_STOP_BEFORE) {
    if (used !== null) logChat("neuron-cap", { used });
    return replyResponse(scriptedReply(parsed), "script", count, secure);
  }
  const model = await modelReply(env, parsed, options.timeoutMs ?? MODEL_TIMEOUT_MS, key, used);
  if (!model) return replyResponse(scriptedReply(parsed), "script", count, secure);
  return replyResponse(model.text, "model", count, secure);
}

const worker = {
  async fetch(request: Request, env: ChatEnv): Promise<Response> {
    return handleChat(request, env);
  },
};

export default worker;
