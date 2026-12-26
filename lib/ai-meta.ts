import { AI_PROVIDERS, aiProvider, askAi, listProviderModels, readAiKeys, type AiProviderId } from "@/lib/ai";
import {
  checkTraining,
  descriptionPrompt,
  friendlyAiFailure,
  type DescriptionTarget,
  isOpeningTraining,
  metaAcceptable,
  parseDescriptionReply,
  rewriteMetaPrompt,
  summaryFromRecommendation,
  readTraining,
  type InstructionSection,
} from "@/lib/ai-meta-instructions";
import { query } from "@/lib/data/db";
import { applySummaryTextBody, readSummary } from "@/lib/page-summary";
import { getPage, getSetting, highestRoleRank, recordAudit, setSetting } from "@/lib/data/operations";
import { getSecretSetting } from "@/lib/secret-settings";
import { nowIso } from "@/lib/data/ids";
import { developmentRecord } from "@/lib/development-settings";
import { extensionAllows, extensionSetRole } from "@/lib/extension-access";
import { parseEnablementSetup, startingTraining } from "@/lib/ai-enablement";
import { enabledExtensionIds, loadExtensionAccess } from "@/lib/extension-state";

export const META_SETUP_KEY = "ai_meta_descriptions";
export const META_CALLER = "ai-meta-descriptions";

export type MetaSetup = {
  provider: string;
  model: string;
  testedProvider: string;
  testedModel: string;
  testedAt: string;
  introduction: string;
  sections: InstructionSection[];
};

export type DescriptionResult = { ok: true; summary: string; meta: string } | { ok: false; message: string };

export function parseMetaSetup(raw: string | null): MetaSetup {
  let parsed: Record<string, unknown> = {};
  try {
    const value = raw ? JSON.parse(raw) : null;
    if (value && typeof value === "object" && !Array.isArray(value)) parsed = value as Record<string, unknown>;
  } catch {
    parsed = {};
  }
  const training = readTraining(parsed);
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

export async function readMetaSetup() {
  const fallback = startingTraining(META_CALLER);
  const raw = await getSetting(META_SETUP_KEY);
  if (raw) {
    const site = parseEnablementSetup(raw, fallback);
    if (!isOpeningTraining(site.introduction, site.sections)) return site;
    return { ...site, introduction: fallback.introduction, sections: fallback.sections };
  }
  const record = await developmentRecord(META_CALLER);
  if (!record?.meta) return parseEnablementSetup(null, fallback);
  const saved = parseEnablementSetup(JSON.stringify(record.meta), fallback);
  if (!isOpeningTraining(saved.introduction, saved.sections)) return saved;
  return { ...saved, introduction: fallback.introduction, sections: fallback.sections };
}

export async function canUseMetaDescriptions(personId: string) {
  if (!(await enabledExtensionIds()).has(META_CALLER)) return false;
  const rank = await highestRoleRank(personId);
  const role = extensionSetRole(await loadExtensionAccess(), META_CALLER, "use");
  return extensionAllows(rank, role);
}

export async function metaAssistReady() {
  const enabled = await enabledExtensionIds();
  if (!enabled.has("ai") || !enabled.has(META_CALLER)) return false;
  const setup = await readMetaSetup();
  if (!setup.provider || !setup.model || !setup.testedAt) return false;
  if (setup.testedProvider !== setup.provider || setup.testedModel !== setup.model) return false;
  const keys = readAiKeys(await getSecretSetting("ai_keys"));
  return Boolean(keys[setup.provider]);
}

export async function saveMetaProvider(input: { provider: string; model: string; actorId: string }) {
  const provider = aiProvider(input.provider);
  if (!provider) return "Choose a provider.";
  const model = input.model.trim();
  if (!/^[^\s]{1,128}$/.test(model)) return "Name the model.";
  const keys = readAiKeys(await getSecretSetting("ai_keys"));
  if (!keys[provider.id]) return "Save a key for that provider under Extensions, then AI.";
  const setup = await readMetaSetup();
  const same = setup.provider === provider.id && setup.model === model;
  await writeSetup({
    ...setup,
    provider: provider.id,
    model,
    testedProvider: same ? setup.testedProvider : "",
    testedModel: same ? setup.testedModel : "",
    testedAt: same ? setup.testedAt : "",
  });
  await recordAudit({ actorId: input.actorId, action: "ai.meta.setup", targetType: "extension", targetId: META_CALLER, result: "ok", detail: { provider: provider.id, model } });
  return "";
}

export async function saveMetaTraining(input: { provider: string; model: string; introduction: string; sections: string; actorId: string }) {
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
  const training = readTraining({ introduction: input.introduction, sections: posted });
  const setup = await readMetaSetup();
  if (provider) {
    const offered = await listProviderModels(provider.id, keys[provider.id] || "");
    const kept = setup.provider === provider.id && setup.model === model;
    if (!offered.includes(model) && !kept) return offered.length ? "Choose a model from the list." : "The models could not be loaded.";
  }
  const same = setup.provider === (provider?.id || "") && setup.model === model;
  await writeSetup({
    ...setup,
    provider: provider?.id || "",
    model,
    testedProvider: same ? setup.testedProvider : "",
    testedModel: same ? setup.testedModel : "",
    testedAt: same ? setup.testedAt : "",
    introduction: training.introduction,
    sections: training.sections,
  });
  await recordAudit({ actorId: input.actorId, action: "ai.meta.training", targetType: "extension", targetId: META_CALLER, result: "ok" });
  return "";
}

export async function restoreMetaTraining(actorId: string) {
  const setup = await readMetaSetup();
  const training = startingTraining(META_CALLER);
  await writeSetup({ ...setup, introduction: training.introduction, sections: training.sections });
  await recordAudit({ actorId, action: "ai.meta.training.restore", targetType: "extension", targetId: META_CALLER, result: "ok" });
  return "";
}

export async function testMetaConnection(actorId: string): Promise<DescriptionResult> {
  try {
    const setup = await readySetup(false);
    if (!setup) return { ok: false, message: friendlyAiFailure(new Error("Choose a provider and a model, then test.")) };
    const result = await askAi({
      caller: META_CALLER,
      provider: setup.provider,
      model: setup.model,
      input: "Reply with the word ready.",
      resources: "require",
    });
    if (!result.text.trim()) return { ok: false, message: friendlyAiFailure(new Error("The provider returned no text.")) };
    setup.testedProvider = setup.provider;
    setup.testedModel = setup.model;
    setup.testedAt = nowIso();
    await writeSetup(setup);
    await recordAudit({ actorId, action: "ai.meta.test", targetType: "extension", targetId: setup.provider, result: "ok", detail: { model: setup.model } });
    return { ok: true, summary: "", meta: "" };
  } catch (error) {
    return { ok: false, message: friendlyAiFailure(error) };
  }
}

export async function recommendPageDescriptions(pageId: string, target: DescriptionTarget): Promise<DescriptionResult> {
  try {
    const setup = await readySetup(true);
    if (!setup) return { ok: false, message: friendlyAiFailure(new Error("Test the model under Extensions, then AI - Meta Descriptions.")) };
    const page = await installPage(pageId);
    if (!page) return { ok: false, message: friendlyAiFailure(new Error("That page is not available.")) };
    const title = String(page.title || "").trim();
    if (!title) return { ok: false, message: friendlyAiFailure(new Error("Save the page title before asking AI.")) };
    const kind = String(page.kind_key || "page");
    const prompt = descriptionPrompt({
      title,
      kind,
      sectionsJson: page.sections_json ? String(page.sections_json) : "",
      introduction: setup.introduction,
      sections: setup.sections,
      target,
    });
    const result = await askAi({
      caller: META_CALLER,
      provider: setup.provider,
      model: setup.model,
      input: prompt,
      resources: "require",
    });
    let parsed = parseDescriptionReply(result.text, target);
    const missing = target === "summary" ? "The reply was not a summary." : "The reply was not a meta description.";
    if (!parsed) return { ok: false, message: friendlyAiFailure(new Error(missing)) };
    if (target === "meta") {
      for (let attempt = 0; attempt < 3 && !metaAcceptable(parsed.meta); attempt += 1) {
        const retry = await askAi({
          caller: META_CALLER,
          provider: setup.provider,
          model: setup.model,
          input: rewriteMetaPrompt(parsed.meta),
          resources: "require",
        });
        parsed = parseDescriptionReply(retry.text, "meta");
        if (!parsed) return { ok: false, message: friendlyAiFailure(new Error(missing)) };
      }
      if (!metaAcceptable(parsed.meta)) return { ok: false, message: "The meta description has to be 155 characters or fewer." };
    }
    return { ok: true, summary: parsed.summary, meta: parsed.meta };
  } catch (error) {
    return { ok: false, message: friendlyAiFailure(error) };
  }
}

export async function saveRecommendedMeta(pageId: string, meta: string, actorId: string): Promise<DescriptionResult> {
  const text = meta.replace(/\s+/g, " ").trim();
  if (!metaAcceptable(text)) return { ok: false, message: "The meta description has to be 155 characters or fewer." };
  const page = await installPage(pageId);
  if (!page) return { ok: false, message: "That page is not available." };
  await query("UPDATE pages SET meta_description = ?, updated_at = ? WHERE id = ? AND company_id IS NULL AND status <> 'archived'", [text, nowIso(), pageId]);
  await recordAudit({ actorId, action: "ai.meta.save", targetType: "page", targetId: pageId, result: "ok" });
  return { ok: true, summary: "", meta: text };
}

export async function saveRecommendedSummary(pageId: string, text: string, actorId: string): Promise<DescriptionResult> {
  const page = await installPage(pageId);
  if (!page) return { ok: false, message: "That page is not available." };
  const html = summaryFromRecommendation(text);
  if (!html) return { ok: false, message: "The summary has to be 500 characters or fewer." };
  const summary = applySummaryTextBody(readSummary(page.summary_json ? String(page.summary_json) : ""), html);
  await query("UPDATE pages SET summary_json = ?, updated_at = ? WHERE id = ? AND company_id IS NULL AND status <> 'archived'", [JSON.stringify(summary), nowIso(), pageId]);
  await recordAudit({ actorId, action: "ai.meta.summary", targetType: "page", targetId: pageId, result: "ok" });
  return { ok: true, summary: summary.text.custom, meta: "" };
}

export function connectedProviders(keys: Record<string, string>) {
  return AI_PROVIDERS.filter((provider) => keys[provider.id]).map((provider) => ({ id: provider.id as AiProviderId, name: provider.name }));
}

async function readySetup(tested: boolean) {
  const enabled = await enabledExtensionIds();
  if (!enabled.has("ai") || !enabled.has(META_CALLER)) return null;
  const setup = await readMetaSetup();
  if (!setup.provider || !setup.model) return null;
  if (tested && (!setup.testedAt || setup.testedProvider !== setup.provider || setup.testedModel !== setup.model)) return null;
  const keys = readAiKeys(await getSecretSetting("ai_keys"));
  if (!keys[setup.provider]) return null;
  return setup;
}

async function installPage(pageId: string) {
  const page = await getPage(pageId);
  if (!page || page.company_id || String(page.status) === "archived") return null;
  return page;
}

async function writeSetup(setup: MetaSetup) {
  await setSetting(META_SETUP_KEY, JSON.stringify(setup));
}
