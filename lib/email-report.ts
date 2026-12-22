export type EmailTotals = {
  id: string;
  title: string;
  sent: number;
  opens: number;
  delivered: number;
  clicks: number;
  spam: number;
  hard: number;
  soft: number;
  unsubscribes: number;
  replies: number;
};

export function emailRateBase(row: Pick<EmailTotals, "sent" | "delivered">) {
  return row.delivered > 0 ? row.delivered : row.sent;
}

export function emailRateLabel(part: number, whole: number) {
  if (!whole) return "—";
  return `${((part / whole) * 100).toFixed(2)}%`;
}

export function bounceKind(type: string) {
  const value = type.trim().toLowerCase();
  if (!value) return "";
  if (value === "permanent" || value === "hard") return "hard";
  return "soft";
}

export type ResendMailEvent = {
  resendId: string;
  kind: "delivered" | "bounced" | "complained";
  bounce: "" | "hard" | "soft";
};

export function resendMailEvent(payload: unknown): ResendMailEvent | null {
  if (!payload || typeof payload !== "object") return null;
  const row = payload as Record<string, unknown>;
  const type = typeof row.type === "string" ? row.type : "";
  const data = row.data && typeof row.data === "object" ? row.data as Record<string, unknown> : null;
  const resendId = typeof data?.email_id === "string" ? data.email_id : "";
  if (!resendId) return null;
  if (type === "email.delivered") return { resendId, kind: "delivered", bounce: "" };
  if (type === "email.complained") return { resendId, kind: "complained", bounce: "" };
  if (type !== "email.bounced") return null;
  const bounce = data?.bounce && typeof data.bounce === "object" ? data.bounce as Record<string, unknown> : {};
  const kind = bounceKind(typeof bounce.type === "string" ? bounce.type : "");
  return { resendId, kind: "bounced", bounce: kind === "hard" ? "hard" : "soft" };
}
