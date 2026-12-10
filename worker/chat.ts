import {
  type ChatMessage,
  capReply,
  CONVERSATION_LIMIT,
  FAST_MODEL,
  guardModelReply,
  limitReply,
  MESSAGE_LIMIT,
  MODEL_TIMEOUT_MS,
  NEURON_LIMIT,
  NEURON_RESERVE,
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
  return now.toISOString().slice(0, 10);
}

function cookiePair(cookie: string | null, name: string): string | null {
  const match = cookie?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return match?.[1] ?? null;
}

function messageCount(cookie: string | null): number {
  const value = Number(cookiePair(cookie, "gmm_n"));
  return Number.isInteger(value) && value > 0 ? value : 0;
}

function conversationId(cookie: string | null): string | null {
  const value = cookiePair(cookie, "gmm_c");
  return value && /^[a-f0-9]{16}$/.test(value) ? value : null;
}

function visitorId(cookie: string | null): string | null {
  const value = cookiePair(cookie, "gmm_v");
  return value && /^[a-f0-9]{16}$/.test(value) ? value : null;
}

function parseMessages(value: unknown): ChatMessage[] | null {
  if (!value || typeof value !== "object" || !("messages" in value)) return null;
  const messages = (value as { messages?: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 80) return null;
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

function replyResponse(
  reply: string,
  source: "model" | "script",
  count: number,
  secure: boolean,
  conversation: string | null,
  visitor: string,
  status = 200,
): Response {
  const headers = new Headers(ROBOTS);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("x-demo-source", source);
  const suffix = `; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400${secure ? "; Secure" : ""}`;
  headers.append("set-cookie", `gmm_n=${count}${suffix}`);
  headers.append("set-cookie", `gmm_v=${visitor}${suffix}`);
  if (conversation) headers.append("set-cookie", `gmm_c=${conversation}${suffix}`);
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

async function rememberNeurons(env: ChatEnv, key: string, used: number, spent: number): Promise<boolean> {
  try {
    await env.USAGE.put(key, String(Math.ceil(used + spent)));
    return true;
  } catch (error) {
    logChat("neuron-write", { message: error instanceof Error ? error.message : "unknown" });
    return false;
  }
}

async function modelReply(env: ChatEnv, messages: ChatMessage[], timeoutMs: number, key: string, used: number): Promise<{ text: string; neurons: number } | null> {
  let settled = false;
  const model = activeModel;
  const run = env.AI.run(model, {
    messages: [{ role: "system", content: systemPrompt(messages) }, ...messages],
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
    void run.then(() => undefined, () => undefined);
    return null;
  }
  if (!outcome) return null;
  const text = guardModelReply(messages, outcome.text);
  if (!text) {
    logChat("ai-reply", { model, empty: outcome.text.trim().length === 0 });
    return null;
  }
  if (outcome.neurons > 0) await rememberNeurons(env, key, used, outcome.neurons);
  return { text, neurons: outcome.neurons };
}

async function visitorKey(label: string, day: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${day}\n${label}`));
  const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `conv:${day}:${hex.slice(0, 16)}`;
}

function newConversationId(): string {
  return crypto.randomUUID().replaceAll("-", "").slice(0, 16);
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
  const now = options.now ?? new Date();
  const day = dayKey(now);
  const cookie = request.headers.get("cookie");
  const existingId = conversationId(cookie);
  const starting = users === 1 || !existingId;
  let conversation: string | null = starting ? null : existingId;
  const count = starting ? users : Math.max(messageCount(cookie) + 1, users);
  const visitor = visitorId(cookie) ?? newConversationId();
  const ip = request.headers.get("cf-connecting-ip")?.trim() ?? "";

  if (starting) {
    if (!ip) {
      logChat("visitor-ip", { missing: true });
      return replyResponse(scriptedReply(parsed), "script", count, secure, null, visitor);
    }
    const keys = [await visitorKey(ip, day), await visitorKey(`v:${visitor}`, day)];
    const started = await Promise.all(keys.map((key) => storedNeurons(env, key)));
    if (started.some((value) => value !== null && value >= CONVERSATION_LIMIT)) {
      logChat("conversation-cap", { used: Math.max(...started.map((value) => value ?? 0)) });
      return replyResponse(capReply(parsed), "script", count, secure, null, visitor);
    }
    if (started.some((value) => value === null)) {
      return replyResponse(scriptedReply(parsed), "script", count, secure, null, visitor);
    }
    for (let index = 0; index < keys.length; index += 1) {
      const recorded = await rememberNeurons(env, keys[index] ?? "", started[index] ?? 0, 1);
      if (!recorded) return replyResponse(scriptedReply(parsed), "script", count, secure, null, visitor);
    }
    conversation = newConversationId();
  }

  if (count > MESSAGE_LIMIT) {
    return replyResponse(limitReply(parsed), "script", count, secure, conversation, visitor);
  }

  if (!ip) {
    logChat("visitor-ip", { missing: true });
    return replyResponse(scriptedReply(parsed), "script", count, secure, conversation, visitor);
  }

  const key = `neurons:${day}`;
  const used = await storedNeurons(env, key);
  if (used === null || used >= NEURON_STOP_BEFORE || used + NEURON_RESERVE >= NEURON_LIMIT) {
    if (used !== null) logChat("neuron-cap", { used });
    return replyResponse(scriptedReply(parsed), "script", count, secure, conversation, visitor);
  }
  const reserved = await rememberNeurons(env, key, used, NEURON_RESERVE);
  if (!reserved) return replyResponse(scriptedReply(parsed), "script", count, secure, conversation, visitor);
  const model = await modelReply(env, parsed, options.timeoutMs ?? MODEL_TIMEOUT_MS, key, used);
  if (!model) return replyResponse(scriptedReply(parsed), "script", count, secure, conversation, visitor);
  return replyResponse(model.text, "model", count, secure, conversation, visitor);
}

const worker = {
  async fetch(request: Request, env: ChatEnv): Promise<Response> {
    return handleChat(request, env);
  },
};

export default worker;
