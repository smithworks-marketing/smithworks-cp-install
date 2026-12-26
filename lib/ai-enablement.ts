import fs from "node:fs";
import path from "node:path";
import { aiProvider, askAi, listProviderModels, readAiKeys } from "@/lib/ai";
import { checkTraining, friendlyAiFailure, instructionText, type InstructionSection } from "@/lib/ai-meta-instructions";
import { nowIso } from "@/lib/data/ids";
import { getSetting, recordAudit, setSetting } from "@/lib/data/operations";
import { getSecretSetting } from "@/lib/secret-settings";
import { enabledExtensionIds } from "@/lib/extension-state";
import { extensionById, extensionDirectory } from "@/lib/extensions";

export type AiEnablementSetup = {
  provider: string;
  model: string;
  testedProvider: string;
  testedModel: string;
  testedAt: string;
  introduction: string;
  sections: InstructionSection[];
};

export type AiEnablementResult = { ok: true; text: string } | { ok: false; message: string };

const EMPTY_TRAINING = { introduction: "", sections: [] as InstructionSection[] };

export function enablementOf(id: string) {
  const extension = extensionById(id);
  if (!extension?.aiEnablement) return null;
  return { id: extension.id, name: extension.name, ...extension.aiEnablement };
}

export function startingTraining(id: string) {
  const enablement = enablementOf(id);
  if (!enablement) return EMPTY_TRAINING;
  const directory = extensionDirectory(id);
  if (!directory || !enablement.training) return EMPTY_TRAINING;
  const file = path.join(directory, enablement.training);
  if (!file.startsWith(directory + path.sep) || !fs.existsSync(file)) return EMPTY_TRAINING;
  try {
    return readTrainingValue(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch {
    return EMPTY_TRAINING;
  }
}

export function parseEnablementSetup(raw: string | null, fallback = EMPTY_TRAINING): AiEnablementSetup {
  let parsed: Record<string, unknown> = {};
  try {
    const value = raw ? JSON.parse(raw) : null;
    if (value && typeof value === "object" && !Array.isArray(value)) parsed = value as Record<string, unknown>;
  } catch {
    parsed = {};
  }
  const training = readTrainingValue(parsed, fallback);
  return {
    provider: aiProvider(String(parsed.provider || ""))?.id || "",
    model: String(parsed.model || "").trim().slice(0, 128),
    testedProvider: aiProvider(String(parsed.testedProvider || ""))?.id || "",
    testedModel: String(parsed.testedModel || "").trim().slice(0, 128),
    testedAt: typeof parsed.testedAt === "string" ? parsed.testedAt : "",
    introduction: training.introduction,
    sections: training.sections,
  };
}

export async function readEnablementSetup(id: string) {
  const enablement = enablementOf(id);
  if (!enablement) return parseEnablementSetup(null);
  const fallback = startingTraining(id);
  const raw = await getSetting(enablement.setupKey);
  if (!raw) return parseEnablementSetup(null, fallback);
  const setup = parseEnablementSetup(raw, fallback);
  if (setup.introduction && setup.sections.length) return setup;
  return { ...setup, introduction: fallback.introduction, sections: fallback.sections };
}

export async function enablementReady(id: string) {
  const enabled = await enabledExtensionIds();
  if (!enabled.has("ai") || !enabled.has(id) || !enablementOf(id)) return false;
  const setup = await readEnablementSetup(id);
  if (!setup.provider || !setup.model || !setup.testedAt) return false;
  if (setup.testedProvider !== setup.provider || setup.testedModel !== setup.model) return false;
  const keys = readAiKeys(await getSecretSetting("ai_keys"));
  return Boolean(keys[setup.provider]);
}

export async function saveEnablementTraining(input: { id: string; provider: string; model: string; introduction: string; sections: string; actorId: string }) {
  const enablement = enablementOf(input.id);
  if (!enablement) return "That extension does not keep AI training.";
  const provider = input.provider ? aiProvider(input.provider) : null;
  if (input.provider && !provider) return "Choose a provider.";
  const model = input.model.trim();
  if (provider && !/^[^\s]{1,128}$/.test(model)) return "Choose a model.";
  const keys = readAiKeys(await getSecretSetting("ai_keys"));
  if (provider && !keys[provider.id]) return "Save a key for that provider under Extensions, then AI.";
  let posted: unknown = null;
  try {
    posted = JSON.parse(input.sections || "[]");
  } catch {
    return "The instruction sections could not be read.";
  }
  const message = checkTraining({ introduction: input.introduction, sections: posted });
  if (message) return message;
  const training = readTrainingValue({ introduction: input.introduction, sections: posted });
  const setup = await readEnablementSetup(input.id);
  if (provider) {
    const offered = await listProviderModels(provider.id, keys[provider.id] || "");
    const kept = setup.provider === provider.id && setup.model === model;
    if (!offered.includes(model) && !kept) return offered.length ? "Choose a model from the list." : "The models could not be loaded.";
  }
  const same = setup.provider === (provider?.id || "") && setup.model === model;
  await writeSetup(enablement.setupKey, {
    ...setup,
    provider: provider?.id || "",
    model,
    testedProvider: same ? setup.testedProvider : "",
    testedModel: same ? setup.testedModel : "",
    testedAt: same ? setup.testedAt : "",
    introduction: training.introduction,
    sections: training.sections,
  });
  await recordAudit({ actorId: input.actorId, action: "ai.enablement.training", targetType: "extension", targetId: input.id, result: "ok" });
  return "";
}

export async function restoreEnablementTraining(id: string, actorId: string) {
  const enablement = enablementOf(id);
  if (!enablement) return "That extension does not keep AI training.";
  const setup = await readEnablementSetup(id);
  const training = startingTraining(id);
  await writeSetup(enablement.setupKey, { ...setup, introduction: training.introduction, sections: training.sections });
  await recordAudit({ actorId, action: "ai.enablement.training.restore", targetType: "extension", targetId: id, result: "ok" });
  return "";
}

export async function testEnablementConnection(id: string, actorId: string): Promise<AiEnablementResult> {
  try {
    const setup = await readySetup(id, false);
    if (!setup) return { ok: false, message: friendlyAiFailure(new Error("Choose a provider and a model, then test.")) };
    const result = await askAi({
      caller: id,
      provider: setup.provider,
      model: setup.model,
      input: "Reply with the word ready.",
      resources: "require",
    });
    if (!result.text.trim()) return { ok: false, message: friendlyAiFailure(new Error("The provider returned no text.")) };
    const enablement = enablementOf(id);
    if (!enablement) return { ok: false, message: "That extension does not keep AI training." };
    setup.testedProvider = setup.provider;
    setup.testedModel = setup.model;
    setup.testedAt = nowIso();
    await writeSetup(enablement.setupKey, setup);
    await recordAudit({ actorId, action: "ai.enablement.test", targetType: "extension", targetId: setup.provider, result: "ok", detail: { model: setup.model } });
    return { ok: true, text: result.text };
  } catch (error) {
    return { ok: false, message: friendlyAiFailure(error) };
  }
}

export async function askEnablement(id: string, input: string): Promise<AiEnablementResult> {
  try {
    const setup = await readySetup(id, true);
    if (!setup) return { ok: false, message: friendlyAiFailure(new Error("Test the model on this extension's Configure tab.")) };
    const result = await askAi({
      caller: id,
      provider: setup.provider,
      model: setup.model,
      input: enablementPrompt(setup, input),
      resources: "require",
    });
    return { ok: true, text: result.text };
  } catch (error) {
    return { ok: false, message: friendlyAiFailure(error) };
  }
}

export function enablementPrompt(setup: Pick<AiEnablementSetup, "introduction" | "sections">, input: string) {
  const index = setup.sections.map((section) => `- ${section.title}: ${section.purpose}`).join("\n");
  const pages = setup.sections.map((section) => `# ${section.title}\n${section.purpose}\n${instructionText(section.body)}`).join("\n\n");
  return [instructionText(setup.introduction), "", "Index", index, "", pages, "", input].join("\n");
}

function readTrainingValue(value: unknown, fallback = EMPTY_TRAINING) {
  if (!value || typeof value !== "object") return { introduction: fallback.introduction, sections: fallback.sections.map((section) => ({ ...section })) };
  const source = value as Record<string, unknown>;
  const introduction = typeof source.introduction === "string" ? source.introduction : "";
  const sections = Array.isArray(source.sections) ? source.sections.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const section = entry as Record<string, unknown>;
    if (typeof section.id !== "string" || typeof section.title !== "string" || typeof section.purpose !== "string" || typeof section.body !== "string") return [];
    return [{ id: section.id, title: section.title, purpose: section.purpose, body: section.body }];
  }) : [];
  if (!introduction && !sections.length) return { introduction: fallback.introduction, sections: fallback.sections.map((section) => ({ ...section })) };
  return { introduction, sections };
}

async function readySetup(id: string, tested: boolean) {
  const enabled = await enabledExtensionIds();
  if (!enabled.has("ai") || !enabled.has(id) || !enablementOf(id)) return null;
  const setup = await readEnablementSetup(id);
  if (!setup.provider || !setup.model) return null;
  if (tested && (!setup.testedAt || setup.testedProvider !== setup.provider || setup.testedModel !== setup.model)) return null;
  const keys = readAiKeys(await getSecretSetting("ai_keys"));
  if (!keys[setup.provider]) return null;
  return setup;
}

async function writeSetup(key: string, setup: AiEnablementSetup) {
  await setSetting(key, JSON.stringify(setup));
}
