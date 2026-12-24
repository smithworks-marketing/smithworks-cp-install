import { enabledExtensionIds } from "@/lib/extension-state";
import { extensionById } from "@/lib/extensions";

export const AI_PROVIDERS = [
  { id: "grok", name: "Grok", url: "https://api.x.ai/v1/chat/completions", style: "openai" },
  { id: "openai", name: "OpenAI", url: "https://api.openai.com/v1/chat/completions", style: "openai" },
  { id: "anthropic", name: "Anthropic", url: "https://api.anthropic.com/v1/messages", style: "anthropic" },
] as const;

export type AiProviderId = (typeof AI_PROVIDERS)[number]["id"];
export type AiResources = "prevent" | "encourage" | "require";

export type AiRequest = {
  caller: string;
  provider: string;
  model: string;
  input: string;
  resources: AiResources;
};

export type AiCall = {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
};

export type AiResult = {
  provider: string;
  model: string;
  resources: AiResources;
  text: string;
};

const RESOURCES = new Set<AiResources>(["prevent", "encourage", "require"]);
const MODEL = /^[^\s]{1,128}$/;

export class AiRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiRequestError";
  }
}

const MODEL_LISTS: Record<AiProviderId, string> = {
  grok: "https://api.x.ai/v1/models",
  openai: "https://api.openai.com/v1/models",
  anthropic: "https://api.anthropic.com/v1/models",
};

const SKIPPED_MODEL = /imagine|image|video|embed|whisper|transcribe|\btts\b|dall-e|moderation|realtime|audio|speech/i;

export function aiProvider(id: string) {
  return AI_PROVIDERS.find((item) => item.id === id) || null;
}

export function readModelIds(raw: string) {
  try {
    const parsed = JSON.parse(raw) as { data?: unknown };
    if (!Array.isArray(parsed.data)) return [];
    const ids: string[] = [];
    for (const item of parsed.data) {
      const id = item && typeof item === "object" ? String((item as { id?: unknown }).id || "").trim() : "";
      if (MODEL.test(id) && !SKIPPED_MODEL.test(id) && !ids.includes(id)) ids.push(id);
    }
    return ids;
  } catch {
    return [];
  }
}

export async function listProviderModels(providerId: string, key: string) {
  const provider = aiProvider(providerId);
  if (!provider || !key) return [];
  const ids: string[] = [];
  let after = "";
  for (let page = 0; page < 5; page += 1) {
    const url = new URL(MODEL_LISTS[provider.id]);
    if (after) url.searchParams.set("after_id", after);
    try {
      const response = await fetch(url, {
        headers: provider.style === "anthropic"
          ? { "x-api-key": key, "anthropic-version": "2023-06-01" }
          : { authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) return ids;
      const raw = await response.text();
      for (const id of readModelIds(raw)) if (!ids.includes(id)) ids.push(id);
      const parsed = JSON.parse(raw) as { has_more?: unknown; last_id?: unknown };
      if (parsed.has_more !== true || typeof parsed.last_id !== "string" || !parsed.last_id) return ids;
      after = parsed.last_id;
    } catch {
      return ids;
    }
  }
  return ids;
}

export function readAiKeys(raw: string | null) {
  const keys: Record<string, string> = {};
  if (!raw) return keys;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return keys;
    for (const provider of AI_PROVIDERS) {
      const value = (parsed as Record<string, unknown>)[provider.id];
      if (typeof value === "string" && value) keys[provider.id] = value;
    }
  } catch {
    return keys;
  }
  return keys;
}

export function keyHint(key: string) {
  return key.length >= 4 ? key.slice(-4) : "";
}

export function nextAiKey(current: string, entered: string) {
  const text = entered.trim();
  if (!text) return current;
  if (/\s/.test(text)) throw new AiRequestError("Enter a key.");
  return text;
}

export function grokReasoningModel(model: string) {
  if (/non-reasoning/.test(model)) return false;
  if (/^grok-4\.(3|5|6|7)(?:-|$)/.test(model)) return true;
  return /^grok-4\.20-/.test(model) && /reasoning|multi-agent/.test(model);
}

export function prepareAiCall(providerId: string, model: string, input: string, key: string): AiCall {
  const provider = aiProvider(providerId);
  if (!provider) throw new AiRequestError("That provider is not connected.");
  if (!key) throw new AiRequestError("That provider is not connected.");
  if (!MODEL.test(model)) throw new AiRequestError("Name the model.");
  if (!input.trim()) throw new AiRequestError("The request is empty.");
  if (provider.style === "anthropic") {
    return {
      url: provider.url,
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: { model, max_tokens: 4096, messages: [{ role: "user", content: input }] },
    };
  }
  const body: Record<string, unknown> = { model, messages: [{ role: "user", content: input }] };
  if (provider.id === "grok" && grokReasoningModel(model)) body.reasoning_effort = "low";
  return {
    url: provider.url,
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body,
  };
}

export function readProviderText(providerId: string, raw: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return "";
  }
  if (!parsed || typeof parsed !== "object") return "";
  const body = parsed as Record<string, unknown>;
  if (aiProvider(providerId)?.style === "anthropic") {
    const content = Array.isArray(body.content) ? body.content[0] : null;
    const text = content && typeof content === "object" ? (content as { text?: unknown }).text : "";
    return typeof text === "string" ? text : "";
  }
  const choice = Array.isArray(body.choices) ? body.choices[0] : null;
  const message = choice && typeof choice === "object" ? (choice as { message?: { content?: unknown } }).message : null;
  return typeof message?.content === "string" ? message.content : "";
}

export function providerFailure(text: string, key: string) {
  const cleaned = key ? text.split(key).join("") : text;
  const sentence = cleaned.replace(/\s+/g, " ").trim().slice(0, 180);
  return sentence || "The provider refused the request.";
}

type AiDeps = {
  enabled?: () => Promise<ReadonlySet<string>>;
  keyFor?: (provider: string) => Promise<string>;
  send?: (call: AiCall) => Promise<{ ok: boolean; text: string }>;
};

export async function askAi(request: AiRequest, deps: AiDeps = {}): Promise<AiResult> {
  const enabled = await (deps.enabled || enabledExtensionIds)();
  if (!enabled.has("ai")) throw new AiRequestError("The AI extension is off.");
  const caller = extensionById(request.caller);
  if (!caller || caller.id === "ai" || !enabled.has(caller.id)) throw new AiRequestError("That extension is off.");
  if (!RESOURCES.has(request.resources)) throw new AiRequestError("Resources are prevent, encourage, or require.");
  const provider = aiProvider(request.provider);
  if (!provider) throw new AiRequestError("That provider is not connected.");
  const key = await (deps.keyFor || storedKey)(provider.id);
  const call = prepareAiCall(provider.id, request.model.trim(), request.input, key);
  const send = deps.send || sendAiCall;
  const response = await send(call);
  if (!response.ok) throw new AiRequestError(providerFailure(response.text, key));
  const text = readProviderText(provider.id, response.text);
  if (!text) throw new AiRequestError("The provider returned no text.");
  return { provider: provider.id, model: request.model.trim(), resources: request.resources, text };
}

async function storedKey(provider: string) {
  const { getSecretSetting } = await import("@/lib/secret-settings");
  return readAiKeys(await getSecretSetting("ai_keys"))[provider] || "";
}

async function sendAiCall(call: AiCall) {
  const response = await fetch(call.url, {
    method: "POST",
    headers: call.headers,
    body: JSON.stringify(call.body),
    signal: AbortSignal.timeout(90000),
  });
  return { ok: response.ok, text: await response.text() };
}
