import { FORM_FIELD_TYPES, FORM_PROPERTIES, PROPERTY_FIELD_TYPES, contactPatch, fieldUsesProperty, pageAddress, publicFormRedirect, propertyKey, readFormFields, thankYouTarget, type FormField } from "../../form-fields";
import { formMessageHtml } from "../../html";
import { readTemplate } from "../../page-template";
import { query } from "../db";
import { createId, createToken, nowIso, sha256 } from "../ids";

import { OperationError } from "./shared";
import { recordAudit } from "./audit";
import { listPublicPages } from "./pages";
import { getSetting } from "./settings";

export async function saveSubmission(input: { title: string; email: string; message: string; companyId?: string | null }) {
  if (!input.email.includes("@")) throw new OperationError("Email is required.");
  if (!input.message.trim()) throw new OperationError("Message is required.");
  const limit = Number((await getSetting("form_rate_per_hour")) || "30");
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const recent = await query<Array<{ n: number }>>("SELECT COUNT(*) AS n FROM submissions WHERE created_at >= ?", [since]);
  if (Number(recent[0]?.n || 0) >= limit) throw new OperationError("The form rate limit has been reached.");
  let form = await query<Array<{ id: string }>>("SELECT id FROM forms WHERE title = ?", [input.title]);
  let formId = form[0]?.id;
  if (!formId) {
    formId = createId();
    await query(
      "INSERT INTO forms (id, company_id, title, fields_json, success_message, redirect_path, created_at, updated_at) VALUES (?, ?, ?, ?, ?, '', ?, ?)",
      [formId, input.companyId || null, input.title, "[]", "Your message was saved.", nowIso(), nowIso()],
    );
  }
  const id = createId();
  await query(
    "INSERT INTO submissions (id, form_id, company_id, payload_json, created_at) VALUES (?, ?, ?, ?, ?)",
    [id, formId, input.companyId || null, JSON.stringify({ email: input.email, message: input.message }), nowIso()],
  );
  await recordAudit({ companyId: input.companyId, action: "form.submit", targetType: "submission", targetId: id, result: "ok" });
  return id;
}

async function upsertContact(values: Record<string, string>, placement: { organizationId: string; ownerId: string; teamId: string }) {
  const email = values.email;
  const existing = await query<Array<{ id: string; owner_id: string; team_id: string }>>(
    "SELECT id, owner_id, team_id FROM contacts WHERE email = ? AND organization_id = ?",
    [email, placement.organizationId],
  );
  const stamp = nowIso();
  const name = [values.first_name, values.last_name].filter(Boolean).join(" ");
  const phone = values.phone || "";
  const company = values.company || "";
  const message = values.message || "";
  let contactId = existing[0]?.id;
  const ownerId = placement.ownerId || existing[0]?.owner_id || "";
  const teamId = placement.teamId || existing[0]?.team_id || "";
  if (contactId) {
    await query(
      `UPDATE contacts SET
        name = IF(? = '', name, ?),
        phone = IF(? = '', phone, ?),
        company = IF(? = '', company, ?),
        message = IF(? = '', message, ?),
        owner_id = ?,
        team_id = ?,
        updated_at = ?
       WHERE id = ?`,
      [name, name, phone, phone, company, company, message, message, ownerId, teamId, stamp, contactId],
    );
  } else {
    contactId = createId();
    await query(
      `INSERT INTO contacts (id, email, name, phone, company, message, created_at, updated_at, organization_id, owner_id, team_id, do_not_email)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [contactId, email, name, phone, company, message, stamp, stamp, placement.organizationId, ownerId, teamId],
    );
  }
  for (const [key, value] of Object.entries(values)) {
    if (!value) continue;
    await query(
      "INSERT INTO contact_values (contact_id, property_key, value) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)",
      [contactId, key, value],
    );
  }
}

export async function saveFormResponse(formId: string, payload: Record<string, string>, companyId?: string | null) {
  const forms = await query<Array<{ id: string; fields_json: string; redirect_path: string; success_message: string; contact_organization_id: string; contact_owner_id: string; contact_team_id: string }>>(
    "SELECT id, fields_json, redirect_path, success_message, contact_organization_id, contact_owner_id, contact_team_id FROM forms WHERE id = ?",
    [formId],
  );
  if (!forms[0]) throw new OperationError("That form is not available.");
  const values = Object.values(payload).map((value) => value.trim()).filter(Boolean);
  if (!values.length) throw new OperationError("A response is required.");
  const catalog = await listProperties();
  const allowed = catalog.map((item) => item.property_key);
  let fields: FormField[] = [];
  try {
    fields = readFormFields(JSON.parse(forms[0].fields_json), allowed).fields.map((field) => fieldUsesProperty(field, catalog));
  } catch {
    fields = [];
  }
  const contact = contactPatch(fields, payload);
  if (contact.error) throw new OperationError(contact.error);
  if (payload.email && !payload.email.includes("@")) throw new OperationError("Email is required.");
  const limit = Number((await getSetting("form_rate_per_hour")) || "30");
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const recent = await query<Array<{ n: number }>>("SELECT COUNT(*) AS n FROM submissions WHERE created_at >= ?", [since]);
  if (Number(recent[0]?.n || 0) >= limit) throw new OperationError("The form rate limit has been reached.");
  const id = createId();
  await query(
    "INSERT INTO submissions (id, form_id, company_id, payload_json, created_at) VALUES (?, ?, ?, ?, ?)",
    [id, formId, companyId || null, JSON.stringify(payload), nowIso()],
  );
  if (contact.values) {
    await upsertContact(contact.values, {
      organizationId: String(forms[0].contact_organization_id || ""),
      ownerId: String(forms[0].contact_owner_id || ""),
      teamId: String(forms[0].contact_team_id || ""),
    });
  }
  await recordAudit({ companyId, action: "form.submit", targetType: "submission", targetId: id, result: "ok" });
  return { id, redirectPath: publicFormRedirect(String(forms[0].redirect_path || "")), message: formMessageHtml(String(forms[0].success_message || "")) };
}

export async function listForms() {
  return query<Array<{ id: string; title: string; fields_json: string; success_message: string; notify_email: string; redirect_path: string; confirm_visitor: number; stack_md: number; created_at: string; updated_at: string }>>(
    "SELECT id, title, fields_json, success_message, notify_email, redirect_path, confirm_visitor, stack_md, created_at, updated_at FROM forms ORDER BY title",
  );
}

export async function getForm(id: string) {
  const rows = await query<Array<{ id: string; title: string; fields_json: string; success_message: string; notify_email: string; redirect_path: string; confirm_visitor: number; stack_md: number; visitor_email_id: string; team_email_id: string; contact_organization_id: string; contact_owner_id: string; contact_team_id: string }>>(
    "SELECT id, title, fields_json, success_message, notify_email, redirect_path, confirm_visitor, stack_md, visitor_email_id, team_email_id, contact_organization_id, contact_owner_id, contact_team_id FROM forms WHERE id = ?",
    [id],
  );
  return rows[0] || null;
}

export async function createForm(title: string) {
  const name = title.trim();
  if (!name) throw new OperationError("A title is required.");
  const id = createId();
  await query(
    "INSERT INTO forms (id, company_id, title, fields_json, success_message, redirect_path, created_at, updated_at, notify_email, confirm_visitor, stack_md) VALUES (?, NULL, ?, '[]', ?, '', ?, ?, '', 0, 1)",
    [id, name, "Your message was saved.", nowIso(), nowIso()],
  );
  await recordAudit({ action: "form.save", targetType: "form", targetId: id, result: "ok" });
  return id;
}

export async function updateForm(input: { id: string; title: string; fields: unknown; successMessage: string; thankYou: string; page: string; parameter: string; url: string; notifyEmail: string; confirmVisitor: boolean; stackMd: boolean; visitorEmailId?: string; teamEmailId?: string; contactOrganizationId?: string; contactOwnerId?: string; contactTeamId?: string }) {
  const current = await getForm(input.id);
  if (!current) throw new OperationError("That form is not available.");
  const title = input.title.trim();
  if (!title) throw new OperationError("A title is required.");
  const catalog = await listProperties();
  const read = readFormFields(input.fields, catalog.map((item) => item.property_key));
  if (read.error) throw new OperationError(read.error);
  for (const section of read.sections) {
    section.fields = section.fields.map((field) => fieldUsesProperty(field, catalog));
  }
  const pages = await listPublicPages();
  const target = thankYouTarget({ kind: input.thankYou, page: input.page, parameter: input.parameter, url: input.url }, pages.map((page) => pageAddress(page)));
  if (target.error) throw new OperationError(target.error);
  const redirectPath = target.path;
  const visitorEmailId = input.visitorEmailId === undefined ? String(current.visitor_email_id || "") : input.visitorEmailId.trim();
  const teamEmailId = input.teamEmailId === undefined ? String(current.team_email_id || "") : input.teamEmailId.trim();
  if (input.visitorEmailId !== undefined && visitorEmailId) {
    const chosen = await query<Array<{ type_key: string }>>("SELECT type_key FROM emails WHERE id = ?", [visitorEmailId]);
    if (chosen[0]?.type_key !== "confirmation") throw new OperationError("Choose a confirmation email.");
  }
  if (input.teamEmailId !== undefined && teamEmailId) {
    const chosen = await query<Array<{ type_key: string }>>("SELECT type_key FROM emails WHERE id = ?", [teamEmailId]);
    if (chosen[0]?.type_key !== "notification") throw new OperationError("Choose a notification email.");
  }
  const confirmVisitor = input.visitorEmailId === undefined ? input.confirmVisitor : Boolean(visitorEmailId);
  const contactOrganizationId = input.contactOrganizationId === undefined ? String(current.contact_organization_id || "") : input.contactOrganizationId;
  const contactOwnerId = input.contactOwnerId === undefined ? String(current.contact_owner_id || "") : input.contactOwnerId;
  const contactTeamId = input.contactTeamId === undefined ? String(current.contact_team_id || "") : input.contactTeamId;
  await query(
    `UPDATE forms SET title = ?, fields_json = ?, success_message = ?, redirect_path = ?, notify_email = ?, confirm_visitor = ?, stack_md = ?, visitor_email_id = ?, team_email_id = ?,
      contact_organization_id = ?, contact_owner_id = ?, contact_team_id = ?, updated_at = ? WHERE id = ?`,
    [title, JSON.stringify({ sections: read.sections }), formMessageHtml(input.successMessage).slice(0, 50000), redirectPath, input.notifyEmail.trim(), confirmVisitor ? 1 : 0, input.stackMd ? 1 : 0, visitorEmailId, teamEmailId, contactOrganizationId, contactOwnerId, contactTeamId, nowIso(), input.id],
  );
  await recordAudit({ action: "form.save", targetType: "form", targetId: input.id, result: "ok" });
}

const CHOICE_TYPES = new Set(["select", "radio", "checkbox"]);

function propertyOptions(raw: string | null, type: string) {
  if (!CHOICE_TYPES.has(type)) return [];
  try {
    const parsed = JSON.parse(raw || "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => String(item).trim()).filter(Boolean).slice(0, 30);
  } catch {
    return [];
  }
}

export async function listProperties() {
  const stamp = nowIso();
  for (const item of FORM_PROPERTIES) {
    await query(
      "INSERT INTO properties (property_key, label, system_property, field_type, created_at) VALUES (?, ?, 1, ?, ?) ON DUPLICATE KEY UPDATE system_property = 1",
      [item.id, item.label, PROPERTY_FIELD_TYPES[item.id] || "text", stamp],
    );
  }
  const rows = await query<Array<{ property_key: string; label: string; system_property: number; field_type: string; options_json: string | null; archived: number }>>(
    "SELECT property_key, label, system_property, field_type, options_json, archived FROM properties",
  );
  const order = new Map<string, number>(FORM_PROPERTIES.map((item, index) => [item.id, index]));
  const types = new Set<string>(FORM_FIELD_TYPES.map((item) => item.id));
  return rows.sort((a, b) => {
    const aSystem = Number(a.system_property) === 1;
    const bSystem = Number(b.system_property) === 1;
    if (aSystem !== bSystem) return aSystem ? -1 : 1;
    if (aSystem && bSystem) return (order.get(a.property_key) ?? 99) - (order.get(b.property_key) ?? 99);
    return a.label.localeCompare(b.label);
  }).map((row) => {
    const fieldType = types.has(row.field_type) ? row.field_type : "text";
    return { ...row, field_type: fieldType, options: propertyOptions(row.options_json, fieldType), archived: Number(row.archived) === 1 };
  });
}

function storedProperty(type: string, options: string[]) {
  const types = new Set<string>(FORM_FIELD_TYPES.map((item) => item.id));
  const fieldType = types.has(type) ? type : "text";
  const cleaned = CHOICE_TYPES.has(fieldType) ? options.map((option) => option.trim()).filter(Boolean).slice(0, 30) : [];
  if (CHOICE_TYPES.has(fieldType) && !cleaned.length) throw new OperationError("Add an option.");
  return { fieldType, optionsJson: JSON.stringify(cleaned) };
}

export async function createProperty(input: { label: string; type: string; options: string[] }) {
  const name = input.label.trim();
  if (!name) throw new OperationError("A label is required.");
  const stored = storedProperty(input.type, input.options);
  const base = propertyKey(name);
  if (base === "name") throw new OperationError("Use First name and Last name for a name.");
  const rows = await listProperties();
  if (rows.some((item) => item.label.toLowerCase() === name.toLowerCase())) throw new OperationError("That property already exists.");
  const existing = new Set(rows.map((item) => item.property_key));
  if (existing.has(base) && FORM_PROPERTIES.some((item) => item.id === base)) throw new OperationError("That property already exists.");
  let key = base;
  let count = 2;
  while (existing.has(key)) {
    key = `${base}_${count}`.slice(0, 64);
    count += 1;
  }
  await query(
    "INSERT INTO properties (property_key, label, system_property, field_type, options_json, created_at) VALUES (?, ?, 0, ?, ?, ?)",
    [key, name.slice(0, 255), stored.fieldType, stored.optionsJson, nowIso()],
  );
  return key;
}

export async function updateProperty(key: string, input: { label: string; type: string; options: string[] }) {
  const name = input.label.trim();
  if (!name) throw new OperationError("A label is required.");
  const rows = await query<Array<{ system_property: number; label: string }>>("SELECT system_property, label FROM properties WHERE property_key = ?", [key]);
  if (!rows[0]) throw new OperationError("That property is not available.");
  const catalog = await listProperties();
  if (catalog.some((item) => item.property_key !== key && item.label.toLowerCase() === name.toLowerCase())) throw new OperationError("That property already exists.");
  if (Number(rows[0].system_property) === 1) {
    await query("UPDATE properties SET label = ? WHERE property_key = ?", [name.slice(0, 255), key]);
    return;
  }
  const stored = storedProperty(input.type, input.options);
  await query("UPDATE properties SET label = ?, field_type = ?, options_json = ? WHERE property_key = ?", [name.slice(0, 255), stored.fieldType, stored.optionsJson, key]);
}

function withoutProperty(raw: unknown, key: string): { value: unknown; removed: boolean } {
  const drop = (rows: unknown[]) => {
    let removed = false;
    const next = rows.filter((row) => {
      if (!row || typeof row !== "object") return true;
      if (String((row as { property?: unknown }).property || "") !== key) return true;
      removed = true;
      return false;
    });
    return { next, removed };
  };
  if (Array.isArray(raw)) {
    const dropped = drop(raw);
    return { value: dropped.next, removed: dropped.removed };
  }
  if (raw && typeof raw === "object" && Array.isArray((raw as { sections?: unknown }).sections)) {
    const source = raw as { sections: unknown[] };
    let removed = false;
    const sections = source.sections.map((section) => {
      if (!section || typeof section !== "object" || !Array.isArray((section as { fields?: unknown }).fields)) return section;
      const record = section as { fields: unknown[] };
      const dropped = drop(record.fields);
      if (dropped.removed) removed = true;
      return { ...record, fields: dropped.next };
    });
    return { value: { ...source, sections }, removed };
  }
  return { value: raw, removed: false };
}

async function customProperty(key: string) {
  const rows = await query<Array<{ system_property: number }>>("SELECT system_property FROM properties WHERE property_key = ?", [key]);
  if (!rows[0]) throw new OperationError("That property is not available.");
  if (Number(rows[0].system_property) === 1) throw new OperationError("A built-in property stays.");
}

export async function formsUsingProperty() {
  const forms = await listForms();
  const uses = new Map<string, Array<{ id: string; title: string }>>();
  for (const form of forms) {
    let fields: unknown = [];
    try {
      fields = JSON.parse(form.fields_json);
    } catch {
      fields = [];
    }
    const keys = new Set(readFormFields(fields).fields.map((field) => field.property).filter(Boolean));
    for (const key of keys) {
      const list = uses.get(key) || [];
      list.push({ id: form.id, title: form.title });
      uses.set(key, list);
    }
  }
  return uses;
}

export async function deleteProperty(key: string) {
  await customProperty(key);
  const forms = await listForms();
  for (const form of forms) {
    let fields: unknown = [];
    try {
      fields = JSON.parse(form.fields_json);
    } catch {
      fields = [];
    }
    const stripped = withoutProperty(fields, key);
    if (!stripped.removed) continue;
    await query("UPDATE forms SET fields_json = ?, updated_at = ? WHERE id = ?", [JSON.stringify(stripped.value), nowIso(), form.id]);
  }
  await query("DELETE FROM contact_values WHERE property_key = ?", [key]);
  await query("DELETE FROM properties WHERE property_key = ?", [key]);
}

export async function archiveProperty(key: string) {
  await customProperty(key);
  await query("UPDATE properties SET archived = 1 WHERE property_key = ?", [key]);
}

export async function restoreProperty(key: string) {
  await customProperty(key);
  await query("UPDATE properties SET archived = 0 WHERE property_key = ?", [key]);
}

export async function listSubmissions() {
  return query<Array<{ id: string; form_id: string; created_at: string; payload_json: string; title: string; notify_status: string; notify_detail: string | null }>>(
    `SELECT s.id, s.form_id, s.created_at, s.payload_json, s.notify_status, s.notify_detail, f.title
     FROM submissions s JOIN forms f ON f.id = s.form_id ORDER BY s.created_at DESC`,
  );
}

export async function deleteForm(id: string) {
  const current = await getForm(id);
  if (!current) throw new OperationError("That form is not available.");
  await query("DELETE FROM submissions WHERE form_id = ?", [id]);
  await query("DELETE FROM forms WHERE id = ?", [id]);
  await recordAudit({ action: "form.delete", targetType: "form", targetId: id, result: "ok" });
}

export async function deleteSubmission(id: string) {
  const rows = await query<Array<{ id: string }>>("SELECT id FROM submissions WHERE id = ?", [id]);
  if (!rows[0]) throw new OperationError("That submission is not available.");
  await query("DELETE FROM submissions WHERE id = ?", [id]);
  await recordAudit({ action: "submission.delete", targetType: "submission", targetId: id, result: "ok" });
}

export async function listFormPlacements() {
  const pages = await query<Array<{ id: string; title: string; slug: string; status: string; is_homepage: number; sections_json: string | null; published_sections_json: string | null }>>(
    "SELECT id, title, slug, status, is_homepage, sections_json, published_sections_json FROM pages WHERE status <> 'archived' ORDER BY title",
  );
  const rows: Array<{ formId: string; pageId: string; title: string; href: string; status: string }> = [];
  for (const page of pages) {
    const draft = readTemplate(page.sections_json)?.formId || "";
    const live = page.status === "published" ? readTemplate(page.published_sections_json)?.formId || "" : "";
    for (const formId of new Set([draft, live].filter(Boolean))) {
      const published = live === formId;
      rows.push({
        formId,
        pageId: page.id,
        title: page.title,
        href: published ? pageAddress(page) : `/admin/pages/${page.id}`,
        status: published ? "Published" : "Draft",
      });
    }
  }
  return rows;
}
