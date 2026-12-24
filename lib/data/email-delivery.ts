import { ensureEmailLibrary, getEmail, getEmailBySystemKey, getEmailChrome } from "@/lib/data/emails";
import { OperationError, getForm, getSetting, listProperties } from "@/lib/data/operations";
import { loadResendConfig, resendBearer, resendSendHtml } from "@/lib/data/resend";
import { INVITATION_KEY, PASSWORD_RESET_KEY, emailChromeForBody, placeUnsubscribeLink, readEmailInstances, renderEmailHtml } from "@/lib/email-document";
import { enabledExtensionIds } from "@/lib/extension-state";
import { readSiteName, siteContactError, siteContactReady } from "@/lib/site-info";
import { loadSiteContact, siteTokens } from "@/lib/site-tokens";
import { resendReady } from "@/lib/resend";
import { prepareTrackedEmail, recordNotificationSent, recordSentEmail } from "@/lib/data/crm";
import { recordEmailSend } from "@/lib/data/email-sends";
import { subscriptionBlocks } from "@/lib/data/subscriptions";
import { query } from "@/lib/data/db";

async function assembledHtml(emailId: string, tokens: Record<string, string>) {
  const email = await getEmail(emailId);
  if (!email) return null;
  const body = readEmailInstances(email.instances_json);
  const [storedHeader, storedFooter] = await Promise.all([getEmailChrome("header"), getEmailChrome("footer")]);
  const chrome = emailChromeForBody(body, storedHeader, storedFooter);
  const site = await siteTokens();
  return {
    emailId: email.id,
    title: email.title,
    subject: email.subject,
    html: renderEmailHtml({
      header: chrome.header,
      body,
      footer: chrome.footer,
      tokens: { ...site, ...tokens },
      baseUrl: process.env.APP_BASE_URL || "https://cp.smithworks.marketing",
      previewText: email.preview_text,
      maxWidth: email.max_width,
      minWidth: email.min_width,
    }),
  };
}

async function contactPropertyTokens(email: string) {
  const catalog = await listProperties();
  const tokens: Record<string, string> = {};
  for (const item of catalog) {
    if (item.archived) continue;
    if (!/^[a-z][a-z0-9_]*$/.test(item.property_key)) continue;
    if (item.property_key === "name" || item.property_key === "link" || item.property_key === "answers") continue;
    tokens[item.property_key] = "";
  }
  if (!email) return tokens;
  const rows = await query<Array<{ property_key: string; value: string }>>(
    "SELECT v.property_key, v.value FROM contacts c JOIN contact_values v ON v.contact_id = c.id WHERE c.email = ?",
    [email],
  );
  for (const row of rows) {
    if (!/^[a-z][a-z0-9_]*$/.test(row.property_key)) continue;
    if (row.property_key === "name" || row.property_key === "link" || row.property_key === "answers") continue;
    tokens[row.property_key] = row.value;
  }
  return tokens;
}

function payloadTokens(payload: Record<string, string>) {
  const tokens: Record<string, string> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (!value.trim()) continue;
    if (!/^[a-z][a-z0-9_]*$/.test(key)) continue;
    if (key === "name" || key === "link" || key === "answers") continue;
    tokens[key] = value;
  }
  return tokens;
}

function withUnsubscribeLink(html: string, href: string) {
  return placeUnsubscribeLink(html, href);
}

async function sendReady(to: string, message: { emailId: string; title: string; subject: string; html: string } | null) {
  if (!to.includes("@") || !message) return false;
  if (await subscriptionBlocks(message.emailId, to)) return false;
  const enabled = await enabledExtensionIds();
  if (!enabled.has("notifications")) return false;
  const config = await loadResendConfig();
  if (!resendReady(config)) return false;
  if (!siteContactReady(await loadSiteContact())) return false;
  let token = "";
  try {
    token = await resendBearer(config);
  } catch {
    return false;
  }
  const origin = process.env.APP_BASE_URL || "https://cp.smithworks.marketing";
  const tracked = await prepareTrackedEmail({ to, subject: message.subject, html: message.html, origin });
  const html = withUnsubscribeLink(tracked.html, `${origin.replace(/\/$/, "")}/unsubscribe/${tracked.token}`);
  const resendId = await resendSendHtml(token, {
    from: `${config.fromName} <${config.fromEmail}>`,
    to,
    subject: message.subject,
    html,
  });
  await recordSentEmail({ contactId: tracked.contactId, token: tracked.token, subject: message.subject });
  await recordEmailSend({ emailId: message.emailId, title: message.title, subject: message.subject, to, resendId, token: tracked.token });
  return true;
}

function inviteFailure(message: string) {
  const text = message.replace(/\s+/g, " ").trim();
  return text.length > 180 ? `${text.slice(0, 179)}…` : text;
}

export async function sendInvitationEmail(input: { to: string; link: string }) {
  await ensureEmailLibrary();
  const email = await getEmailBySystemKey(INVITATION_KEY);
  if (!email) return "The invitation email could not be sent.";
  const siteName = readSiteName(await getSetting("site_name"));
  const contact = await contactPropertyTokens(input.to);
  const message = await assembledHtml(email.id, {
    siteName,
    ...contact,
    name: input.to,
    email: input.to,
    link: input.link,
    answers: "",
  });
  if (!input.to.includes("@") || !message) return "The invitation email could not be sent.";
  if (await subscriptionBlocks(message.emailId, input.to)) return "This address is not accepting this email.";
  const enabled = await enabledExtensionIds();
  if (!enabled.has("notifications")) return "Turn Notifications on before an invitation can be sent.";
  const config = await loadResendConfig();
  if (!resendReady(config)) return "Resend is not ready to send. Open Resend and finish the sign-in, the from address, and a verified domain.";
  if (siteContactError(await loadSiteContact())) return "Add the address, phone, and email on Site information before an invitation can be sent.";
  try {
    const token = await resendBearer(config);
    const origin = process.env.APP_BASE_URL || "https://cp.smithworks.marketing";
    const tracked = await prepareTrackedEmail({ to: input.to, subject: message.subject, html: message.html, origin });
    const html = withUnsubscribeLink(tracked.html, `${origin.replace(/\/$/, "")}/unsubscribe/${tracked.token}`);
    const resendId = await resendSendHtml(token, {
      from: `${config.fromName} <${config.fromEmail}>`,
      to: input.to,
      subject: message.subject,
      html,
    });
    await recordSentEmail({ contactId: tracked.contactId, token: tracked.token, subject: message.subject });
    await recordEmailSend({ emailId: message.emailId, title: message.title, subject: message.subject, to: input.to, resendId, token: tracked.token });
  } catch (error) {
    return inviteFailure(error instanceof Error ? error.message : "The invitation email could not be sent.");
  }
  return "";
}

export async function sendPasswordResetEmail(input: { to: string; name: string; link: string }) {
  await ensureEmailLibrary();
  const email = await getEmailBySystemKey(PASSWORD_RESET_KEY);
  if (!email) return false;
  const siteName = readSiteName(await getSetting("site_name"));
  const contact = await contactPropertyTokens(input.to);
  const message = await assembledHtml(email.id, {
    siteName,
    ...contact,
    name: input.name,
    email: input.to,
    link: input.link,
    answers: "",
  });
  return sendReady(input.to, message);
}

type DeliveryPart = "visitor" | "team";
type DeliveryState = "sent" | "failed" | "saved";

export function deliverySummary(detail: Record<string, string> | null, status = "") {
  const names: Record<string, string> = { visitor: "Visitor", team: "Team" };
  const states: Record<string, string> = { sent: "sent", failed: "failed", saved: "saved" };
  const parts = Object.entries(detail || {}).filter((entry): entry is [string, DeliveryState] => entry[1] === "sent" || entry[1] === "failed" || entry[1] === "saved");
  if (!parts.length) {
    const label = status === "failed" ? "Failed" : status === "sent" ? "Sent" : "Saved";
    return { label, retry: status === "failed" };
  }
  const label = parts.map(([part, state]) => `${names[part] || part} ${states[state]}`).join(". ");
  const retry = parts.some(([, state]) => state === "failed" || state === "saved");
  return { label, retry };
}

function summaryStatus(detail: Record<string, DeliveryState>) {
  const values = Object.values(detail);
  if (values.includes("failed")) return "failed";
  if (values.includes("sent")) return "sent";
  return "saved";
}

async function writeDelivery(submissionId: string, detail: Record<string, DeliveryState>) {
  await query("UPDATE submissions SET notify_status = ?, notify_detail = ? WHERE id = ?", [summaryStatus(detail), JSON.stringify(detail), submissionId]);
}

async function formTokens(payload: Record<string, string>) {
  const siteName = readSiteName(await getSetting("site_name"));
  const answers = Object.entries(payload).filter(([, value]) => value.trim()).map(([key, value]) => `${key}: ${value}`).join("\n");
  const contact = await contactPropertyTokens(payload.email || "");
  return {
    siteName,
    ...contact,
    ...payloadTokens(payload),
    name: [payload.first_name, payload.last_name].filter(Boolean).join(" ") || payload.name || "",
    email: payload.email || "",
    link: "",
    answers,
  };
}

async function contactRefusesEmail(email: string, organizationId: string) {
  const rows = await query<Array<{ do_not_email: number }>>(
    "SELECT do_not_email FROM contacts WHERE email = ? AND organization_id = ? LIMIT 1",
    [email.trim().toLowerCase(), organizationId || ""],
  );
  return Number(rows[0]?.do_not_email) === 1;
}

async function mailReady() {
  const enabled = await enabledExtensionIds();
  if (!enabled.has("notifications")) return false;
  const config = await loadResendConfig();
  return resendReady(config) && siteContactReady(await loadSiteContact());
}

async function sendOne(job: { id: string; to: string; part: DeliveryPart }, tokens: Record<string, string>, payload: Record<string, string>) {
  try {
    const message = await assembledHtml(job.id, tokens);
    if (message && await sendReady(job.to, message)) {
      if (payload.email && job.to !== payload.email) await recordNotificationSent(payload.email, job.to, message.subject);
      return "sent" as const;
    }
    return "saved" as const;
  } catch {
    return "failed" as const;
  }
}

export async function deliverFormEmails(formId: string, payload: Record<string, string>, submissionId: string) {
  if (!submissionId) return;
  const form = await getForm(formId);
  if (!form) return;
  const jobs: Array<{ part: DeliveryPart; id: string; to: string }> = [];
  if (form.visitor_email_id && payload.email && !(await contactRefusesEmail(payload.email, form.contact_organization_id || ""))) jobs.push({ part: "visitor", id: form.visitor_email_id, to: payload.email });
  if (form.team_email_id && form.notify_email) jobs.push({ part: "team", id: form.team_email_id, to: form.notify_email });
  if (!jobs.length) return;
  const detail: Record<string, DeliveryState> = {};
  if (!(await mailReady())) {
    for (const job of jobs) detail[job.part] = "saved";
    await writeDelivery(submissionId, detail);
    return;
  }
  const tokens = await formTokens(payload);
  for (const job of jobs) detail[job.part] = await sendOne(job, tokens, payload);
  await writeDelivery(submissionId, detail);
}

export async function retryFailedFormEmails(submissionId: string) {
  const rows = await query<Array<{ id: string; form_id: string; payload_json: string; notify_detail: string | null }>>(
    "SELECT id, form_id, payload_json, notify_detail FROM submissions WHERE id = ?",
    [submissionId],
  );
  const row = rows[0];
  if (!row) throw new OperationError("That submission is not available.");
  let saved: Record<string, string> = {};
  try {
    const parsed = JSON.parse(row.notify_detail || "{}") as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) saved = parsed as Record<string, string>;
  } catch {
    saved = {};
  }
  const pending = (["visitor", "team"] as DeliveryPart[]).filter((part) => saved[part] === "failed" || saved[part] === "saved");
  if (!pending.length) throw new OperationError("Those emails were already sent.");
  if (!(await mailReady())) throw new OperationError("Add the address, phone, and email on Site information, and finish Resend, before an email can send.");
  const form = await getForm(row.form_id);
  if (!form) throw new OperationError("That form is not available.");
  let payload: Record<string, string> = {};
  try {
    const parsed = JSON.parse(row.payload_json) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      payload = Object.fromEntries(Object.entries(parsed as Record<string, unknown>).map(([key, value]) => [key, String(value ?? "")]));
    }
  } catch {
    payload = {};
  }
  const jobs: Array<{ part: DeliveryPart; id: string; to: string }> = [];
  for (const part of pending) {
    if (part === "visitor" && form.visitor_email_id && payload.email && !(await contactRefusesEmail(payload.email, form.contact_organization_id || ""))) jobs.push({ part, id: form.visitor_email_id, to: payload.email });
    if (part === "team" && form.team_email_id && form.notify_email) jobs.push({ part, id: form.team_email_id, to: form.notify_email });
  }
  if (!jobs.length) throw new OperationError("That email is no longer on the form.");
  const detail: Record<string, DeliveryState> = {};
  for (const [part, state] of Object.entries(saved)) {
    if (state === "sent" || state === "failed" || state === "saved") detail[part] = state;
  }
  const tokens = await formTokens(payload);
  for (const job of jobs) detail[job.part] = await sendOne(job, tokens, payload);
  await writeDelivery(row.id, detail);
  if (jobs.some((job) => detail[job.part] !== "sent")) throw new OperationError("That email could not be sent. It can be tried again.");
}
