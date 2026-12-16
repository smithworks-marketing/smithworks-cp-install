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

export function aiProvider(id: string) {
  return AI_PROVIDERS.find((item) => item.id === id) || null;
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
  return {
    url: provider.url,
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: { model, messages: [{ role: "user", content: input }] },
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
  const { getSetting } = await import("@/lib/data/operations");
  return readAiKeys(await getSetting("ai_keys"))[provider] || "";
}

async function sendAiCall(call: AiCall) {
  const response = await fetch(call.url, {
    method: "POST",
    headers: call.headers,
    body: JSON.stringify(call.body),
    signal: AbortSignal.timeout(30000),
  });
  return { ok: response.ok, text: await response.text() };
}
