import { query } from "@/lib/data/db";
import { createId, nowIso } from "@/lib/data/ids";
import type { EmailTotals } from "@/lib/email-report";

export async function recordEmailSend(input: { emailId: string; title: string; subject: string; to: string; resendId: string; token: string }) {
  if (!input.token) return;
  await query(
    `INSERT INTO email_sends (id, email_id, title, subject, to_email, resend_id, token, sent_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [createId(), input.emailId, input.title.slice(0, 255), input.subject.slice(0, 255), input.to.trim().toLowerCase(), input.resendId.slice(0, 64), input.token, nowIso()],
  );
}

export async function noteEmailOpen(token: string) {
  if (!token) return;
  const now = nowIso();
  await query(
    "UPDATE email_sends SET open_count = open_count + 1, opened_at = CASE WHEN opened_at = '' THEN ? ELSE opened_at END WHERE token = ?",
    [now, token],
  );
}

export async function noteEmailClick(token: string) {
  if (!token) return;
  const now = nowIso();
  await query(
    "UPDATE email_sends SET click_count = click_count + 1, clicked_at = CASE WHEN clicked_at = '' THEN ? ELSE clicked_at END WHERE token = ?",
    [now, token],
  );
}

export async function noteEmailDelivered(resendId: string) {
  if (!resendId) return;
  await query("UPDATE email_sends SET delivered_at = ? WHERE resend_id = ? AND delivered_at = ''", [nowIso(), resendId]);
}

export async function noteEmailBounce(resendId: string, bounce: "hard" | "soft") {
  if (!resendId) return;
  await query("UPDATE email_sends SET bounce = ? WHERE resend_id = ? AND bounce = ''", [bounce, resendId]);
}

export async function noteEmailComplaint(resendId: string) {
  if (!resendId) return;
  await query("UPDATE email_sends SET complained_at = ? WHERE resend_id = ? AND complained_at = ''", [nowIso(), resendId]);
}

export async function noteEmailUnsubscribed(input: { email: string; subscriptionId: string }) {
  const address = input.email.trim().toLowerCase();
  if (!address || !input.subscriptionId) return;
  const now = nowIso();
  await query(
    `UPDATE email_sends s
     JOIN emails e ON e.id = s.email_id
     SET s.unsubscribed_at = ?
     WHERE s.to_email = ? AND e.subscription_id = ? AND s.unsubscribed_at = ''`,
    [now, address, input.subscriptionId],
  );
}

export async function emailSendByToken(token: string) {
  const rows = await query<Array<{ to_email: string; email_id: string; title: string }>>(
    "SELECT to_email, email_id, title FROM email_sends WHERE token = ? LIMIT 1",
    [token],
  );
  return rows[0] || null;
}

export async function emailReportRows(): Promise<EmailTotals[]> {
  const rows = await query<Array<Record<string, string | number>>>(
    `SELECT CASE WHEN email_id = '' THEN CONCAT('subject:', subject) ELSE email_id END AS id,
            MAX(title) AS title,
            COUNT(*) AS sent,
            SUM(opened_at <> '') AS opens,
            SUM(delivered_at <> '') AS delivered,
            SUM(clicked_at <> '') AS clicks,
            SUM(complained_at <> '') AS spam,
            SUM(bounce = 'hard') AS hard,
            SUM(bounce = 'soft') AS soft,
            SUM(unsubscribed_at <> '') AS unsubscribes
     FROM email_sends
     GROUP BY CASE WHEN email_id = '' THEN CONCAT('subject:', subject) ELSE email_id END
     ORDER BY MAX(sent_at) DESC`,
  );
  return rows.map((row) => ({
    id: String(row.id),
    title: String(row.title || "Email"),
    sent: Number(row.sent || 0),
    opens: Number(row.opens || 0),
    delivered: Number(row.delivered || 0),
    clicks: Number(row.clicks || 0),
    spam: Number(row.spam || 0),
    hard: Number(row.hard || 0),
    soft: Number(row.soft || 0),
    unsubscribes: Number(row.unsubscribes || 0),
    replies: 0,
  }));
}
