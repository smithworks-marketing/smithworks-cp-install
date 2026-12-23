import { getSetting, setSetting } from "@/lib/data/operations";
import { getSecretSetting, setSecretSetting } from "@/lib/secret-settings";
import { loadResendConfig, resendBearer, resendCreateWebhook } from "@/lib/data/resend";
import { noteEmailBounce, noteEmailComplaint, noteEmailDelivered } from "@/lib/data/email-sends";
import { resendMailEvent } from "@/lib/email-report";
import { hubspotSiteOrigin } from "@/lib/hubspot";
import { resendReady } from "@/lib/resend";
import { resendWebhookValid } from "@/lib/resend-webhook";

const HOUR = 60 * 60 * 1000;

export async function ensureResendWebhook(now = Date.now()) {
  if (await getSetting("resend_webhook_id")) return;
  const attempt = Date.parse(await getSetting("resend_webhook_attempt") || "");
  if (Number.isFinite(attempt) && now - attempt < HOUR) return;
  await setSetting("resend_webhook_attempt", new Date(now).toISOString());
  const config = await loadResendConfig();
  if (!resendReady(config)) return;
  const token = await resendBearer(config);
  const created = await resendCreateWebhook(token, `${hubspotSiteOrigin()}/api/resend/webhook`);
  await setSetting("resend_webhook_id", created.id);
  await setSecretSetting("resend_webhook_secret", created.secret);
  await setSetting("resend_webhook_error", "");
}

export async function acceptResendWebhook(body: string, headers: { id: string; timestamp: string; signature: string }) {
  const secret = await getSecretSetting("resend_webhook_secret");
  if (!secret || !resendWebhookValid(body, headers, secret)) return false;
  let payload: unknown = null;
  try {
    payload = JSON.parse(body);
  } catch {
    return false;
  }
  const event = resendMailEvent(payload);
  if (!event) return true;
  if (event.kind === "delivered") await noteEmailDelivered(event.resendId);
  if (event.kind === "complained") await noteEmailComplaint(event.resendId);
  if (event.kind === "bounced") await noteEmailBounce(event.resendId, event.bounce === "hard" ? "hard" : "soft");
  return true;
}
