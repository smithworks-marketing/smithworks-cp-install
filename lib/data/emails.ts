import { query } from "@/lib/data/db";
import { createId, nowIso } from "@/lib/data/ids";
import { OperationError, getFileByName, getSetting, setSetting } from "@/lib/data/operations";
import {
  EMAIL_MODULES,
  EMAIL_TYPES,
  copyEmailInstances,
  emailCanvasWidth,
  emailModuleDefault,
  emailTypeById,
  footerChromeInstances,
  headerChromeInstances,
  isEmailModule,
  readEmailInstances,
  sampleEmailInstances,
  standardTemplateInstances,
  untouchedEmailTemplate,
  type EmailInstance,
  type EmailModule,
} from "@/lib/email-document";
import { SYSTEM_EMAILS } from "@/lib/system-emails";

export type EmailRow = {
  id: string;
  title: string;
  type_key: string;
  subject: string;
  preview_text: string;
  instances_json: string;
  template_id: string;
  system_key: string;
  subscription_id: string;
  max_width: string;
  min_width: string;
  updated_at: string;
};

export type EmailTemplateRow = {
  id: string;
  title: string;
  instances_json: string;
  status: string;
  updated_at: string;
};

function instancesJson(instances: EmailInstance[]) {
  return JSON.stringify(instances.map((item) => ({ id: item.id, module: item.module, settings: item.settings })));
}

export async function listEmailModuleDefaults() {
  const rows = await query<Array<{ module_key: string; settings_json: string }>>("SELECT module_key, settings_json FROM email_module_defaults");
  const defaults = {} as Record<EmailModule, Record<string, unknown>>;
  for (const module of EMAIL_MODULES) defaults[module] = emailModuleDefault(module);
  for (const row of rows) {
    if (!isEmailModule(row.module_key)) continue;
    try {
      const parsed = JSON.parse(row.settings_json) as Record<string, unknown>;
      defaults[row.module_key] = { ...emailModuleDefault(row.module_key), ...parsed };
    } catch {
      defaults[row.module_key] = emailModuleDefault(row.module_key);
    }
  }
  return defaults;
}

export async function saveEmailModuleDefault(module: string, settings: Record<string, unknown>) {
  if (!isEmailModule(module)) throw new OperationError("That email module was not found.");
  const stored = readEmailInstances(JSON.stringify([{ id: "default", module, settings }]))[0]?.settings || emailModuleDefault(module);
  const now = nowIso();
  const json = JSON.stringify(stored);
  const existing = await query<Array<{ module_key: string }>>("SELECT module_key FROM email_module_defaults WHERE module_key = ?", [module]);
  if (existing[0]) await query("UPDATE email_module_defaults SET settings_json = ?, updated_at = ? WHERE module_key = ?", [json, now, module]);
  else await query("INSERT INTO email_module_defaults (module_key, settings_json, updated_at) VALUES (?, ?, ?)", [module, json, now]);
}

export async function listEmailTemplates() {
  return query<EmailTemplateRow[]>("SELECT id, title, instances_json, status, updated_at FROM email_templates ORDER BY title");
}

export async function getEmailTemplate(id: string) {
  const rows = await query<EmailTemplateRow[]>("SELECT id, title, instances_json, status, updated_at FROM email_templates WHERE id = ?", [id]);
  return rows[0] || null;
}

export async function emailCountsByTemplate() {
  const rows = await query<Array<{ template_id: string; n: number }>>("SELECT template_id, COUNT(*) AS n FROM emails WHERE template_id <> '' GROUP BY template_id");
  return new Map(rows.map((row) => [row.template_id, Number(row.n || 0)]));
}

export async function createEmailTemplate(title: string) {
  const name = title.trim();
  if (!name) throw new OperationError("A name is required.");
  const defaults = await listEmailModuleDefaults();
  const instances = copyEmailInstances(standardTemplateInstances(), createId).map((item) => ({ ...item, settings: { ...defaults[item.module] } }));
  const id = createId();
  const now = nowIso();
  await query(
    "INSERT INTO email_templates (id, title, instances_json, status, created_at, updated_at) VALUES (?, ?, ?, 'active', ?, ?)",
    [id, name.slice(0, 255), instancesJson(instances), now, now],
  );
  return id;
}

export async function saveEmailTemplate(input: { id: string; title: string; instances: EmailInstance[] }) {
  const current = await getEmailTemplate(input.id);
  if (!current) throw new OperationError("That email template was not found.");
  const title = input.title.trim();
  if (!title) throw new OperationError("A name is required.");
  await query("UPDATE email_templates SET title = ?, instances_json = ?, updated_at = ? WHERE id = ?", [title.slice(0, 255), instancesJson(readEmailInstances(JSON.stringify(input.instances))), nowIso(), input.id]);
}

export async function archiveEmailTemplate(id: string) {
  const current = await getEmailTemplate(id);
  if (!current) throw new OperationError("That email template was not found.");
  await query("UPDATE email_templates SET status = 'archived', updated_at = ? WHERE id = ?", [nowIso(), id]);
}

export async function deleteEmailTemplate(id: string) {
  const current = await getEmailTemplate(id);
  if (!current) throw new OperationError("That email template was not found.");
  await query("DELETE FROM email_templates WHERE id = ?", [id]);
}

export async function listEmails() {
  return query<EmailRow[]>("SELECT id, title, type_key, subject, preview_text, instances_json, template_id, system_key, subscription_id, max_width, min_width, updated_at FROM emails ORDER BY title");
}

export async function listRecentEmails(limit = 5) {
  const count = Math.min(20, Math.max(1, Math.floor(limit)));
  return query<Array<{ id: string; title: string }>>(
    `SELECT id, title FROM emails ORDER BY updated_at DESC, title LIMIT ${count}`,
  );
}

export async function getEmail(id: string) {
  const rows = await query<EmailRow[]>("SELECT id, title, type_key, subject, preview_text, instances_json, template_id, system_key, subscription_id, max_width, min_width, updated_at FROM emails WHERE id = ?", [id]);
  return rows[0] || null;
}

export async function getEmailBySystemKey(key: string) {
  const rows = await query<EmailRow[]>("SELECT id, title, type_key, subject, preview_text, instances_json, template_id, system_key, subscription_id, max_width, min_width, updated_at FROM emails WHERE system_key = ?", [key]);
  return rows[0] || null;
}

export async function createEmail(input: { title: string; typeKey: string; templateId: string }) {
  const title = input.title.trim();
  if (!title) throw new OperationError("A name is required.");
  const type = emailTypeById(input.typeKey);
  if (!type) throw new OperationError("Choose an email type.");
  const template = await getEmailTemplate(input.templateId);
  if (!template || template.status !== "active") throw new OperationError("Choose an email template.");
  const id = createId();
  const now = nowIso();
  const instances = copyEmailInstances(readEmailInstances(template.instances_json), createId);
  await query(
    "INSERT INTO emails (id, title, type_key, subject, instances_json, template_id, system_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, '', ?, ?)",
    [id, title.slice(0, 255), type.id, title.slice(0, 255), instancesJson(instances), template.id, now, now],
  );
  return id;
}

export async function saveEmail(input: { id: string; title: string; subject: string; preview: string; instances: EmailInstance[]; subscriptionId: string; maxWidth: string; minWidth: string }) {
  const current = await getEmail(input.id);
  if (!current) throw new OperationError("That email was not found.");
  const title = input.title.trim();
  const subject = input.subject.trim();
  if (!title) throw new OperationError("A name is required.");
  if (!subject) throw new OperationError("A subject is required.");
  const subscriptionId = current.system_key ? current.subscription_id : input.subscriptionId;
  if (!subscriptionId) throw new OperationError("Choose a subscription.");
  const chosen = await query<Array<{ id: string }>>("SELECT id FROM email_subscriptions WHERE id = ? LIMIT 1", [subscriptionId]);
  if (!chosen[0]) throw new OperationError("Choose a subscription.");
  const width = emailCanvasWidth(input.maxWidth, input.minWidth);
  await query(
    "UPDATE emails SET title = ?, subject = ?, preview_text = ?, instances_json = ?, subscription_id = ?, max_width = ?, min_width = ?, updated_at = ? WHERE id = ?",
    [title.slice(0, 255), subject.slice(0, 255), input.preview.trim().slice(0, 255), instancesJson(readEmailInstances(JSON.stringify(input.instances))), subscriptionId, width.max, width.min, nowIso(), input.id],
  );
}

export async function deleteEmail(id: string) {
  const current = await getEmail(id);
  if (!current) throw new OperationError("That email was not found.");
  if (current.system_key) throw new OperationError("This email stays in the list.");
  await query("DELETE FROM emails WHERE id = ?", [id]);
}

export async function getEmailChrome(slot: "header" | "footer") {
  const rows = await query<Array<{ instances_json: string }>>("SELECT instances_json FROM email_chrome WHERE slot = ?", [slot]);
  return readEmailInstances(rows[0]?.instances_json || "[]");
}

export async function saveEmailChrome(slot: "header" | "footer", instances: EmailInstance[]) {
  const json = instancesJson(readEmailInstances(JSON.stringify(instances)));
  const now = nowIso();
  const existing = await query<Array<{ slot: string }>>("SELECT slot FROM email_chrome WHERE slot = ?", [slot]);
  if (existing[0]) await query("UPDATE email_chrome SET instances_json = ?, updated_at = ? WHERE slot = ?", [json, now, slot]);
  else await query("INSERT INTO email_chrome (slot, instances_json, updated_at) VALUES (?, ?, ?)", [slot, json, now]);
}

const EMAIL_BASE = "email_module_base";

function oneLineName(settings: Record<string, unknown>) {
  const text = typeof settings.text === "string" ? settings.text : "";
  const html = typeof settings.html === "string" ? settings.html.trim() : "";
  return text === "{siteName}" && !html;
}

export async function ensureEmailModuleBase() {
  if ((await getSetting(EMAIL_BASE)) === "1") return;
  const picture = await getFileByName("sw-portal-hero.jpg");
  const mediaFile = picture ? String(picture.id) : "";
  for (const module of EMAIL_MODULES) {
    const settings = emailModuleDefault(module);
    if (module === "media" && mediaFile) {
      settings.file = mediaFile;
      settings.src = `/files/${mediaFile}?inline=1`;
    }
    await saveEmailModuleDefault(module, settings);
  }
  const templates = await listEmailTemplates();
  if (!templates.some((item) => item.title === "Sample" && item.status === "active")) {
    const now = nowIso();
    const instances = copyEmailInstances(sampleEmailInstances(mediaFile), createId);
    await query(
      "INSERT INTO email_templates (id, title, instances_json, status, created_at, updated_at) VALUES (?, 'Sample', ?, 'active', ?, ?)",
      [createId(), instancesJson(instances), now, now],
    );
  }
  const header = await getEmailChrome("header");
  const starterHeader = header.length === 1 && header[0]?.module === "headers" && oneLineName(header[0].settings);
  if (starterHeader) await saveEmailChrome("header", copyEmailInstances(headerChromeInstances(), createId));
  const footer = await getEmailChrome("footer");
  if (!footer.length) await saveEmailChrome("footer", copyEmailInstances(footerChromeInstances(), createId));
  for (const template of templates) {
    const instances = readEmailInstances(template.instances_json);
    let changed = false;
    const next = instances.map((item) => {
      if ((item.module === "email-header" || item.module === "email-footer") && oneLineName(item.settings)) {
        changed = true;
        return { ...item, settings: emailModuleDefault(item.module) };
      }
      if (item.module === "rich-text" && item.settings.html === "<p>Write the message here.</p>") {
        changed = true;
        return { ...item, settings: emailModuleDefault("rich-text") };
      }
      return item;
    });
    if (changed) await query("UPDATE email_templates SET instances_json = ?, updated_at = ? WHERE id = ?", [instancesJson(next), nowIso(), template.id]);
  }
  await setSetting(EMAIL_BASE, "1");
}

export async function ensureEmailLibrary() {
  const defaults = await listEmailModuleDefaults();
  for (const module of EMAIL_MODULES) {
    const rows = await query<Array<{ module_key: string }>>("SELECT module_key FROM email_module_defaults WHERE module_key = ?", [module]);
    if (!rows[0]) await saveEmailModuleDefault(module, defaults[module]);
  }
  const templates = await query<Array<{ n: number }>>("SELECT COUNT(*) AS n FROM email_templates");
  if (Number(templates[0]?.n || 0) === 0) {
    const id = createId();
    const now = nowIso();
    const instances = copyEmailInstances(standardTemplateInstances(), createId).map((item) => ({ ...item, settings: { ...defaults[item.module] } }));
    await query(
      "INSERT INTO email_templates (id, title, instances_json, status, created_at, updated_at) VALUES (?, 'Standard', ?, 'active', ?, ?)",
      [id, instancesJson(instances), now, now],
    );
  }
  const savedTemplates = await listEmailTemplates();
  for (const template of savedTemplates) {
    if (!untouchedEmailTemplate(readEmailInstances(template.instances_json))) continue;
    const next = copyEmailInstances(standardTemplateInstances(), createId).map((item) => ({ ...item, settings: { ...defaults[item.module] } }));
    await query("UPDATE email_templates SET instances_json = ?, updated_at = ? WHERE id = ?", [instancesJson(next), nowIso(), template.id]);
  }
  for (const slot of ["header", "footer"] as const) {
    const rows = await query<Array<{ slot: string }>>("SELECT slot FROM email_chrome WHERE slot = ?", [slot]);
    if (rows[0]) continue;
    const instances = slot === "header" ? headerChromeInstances() : footerChromeInstances();
    await query("INSERT INTO email_chrome (slot, instances_json, updated_at) VALUES (?, ?, ?)", [slot, instancesJson(instances), nowIso()]);
  }
  await ensureEmailModuleBase();
  const template = savedTemplates.find((item) => item.status === "active");
  for (const systemEmail of SYSTEM_EMAILS) {
    if (await getEmailBySystemKey(systemEmail.key)) continue;
    const id = createId();
    const now = nowIso();
    await query(
      "INSERT INTO emails (id, title, type_key, subject, instances_json, template_id, system_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [id, systemEmail.title, systemEmail.type, systemEmail.subject, instancesJson(systemEmail.instances), template?.id || "", systemEmail.key, now, now],
    );
  }
  return EMAIL_TYPES;
}
