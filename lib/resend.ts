export type ResendRecord = { type: string; name: string; value: string; status: string };

export type ResendConfig = {
  apiKey: string;
  accessToken: string;
  refreshToken: string;
  tokenExpiresAt: string;
  grantedScope: string;
  domain: string;
  domainId: string;
  fromName: string;
  fromEmail: string;
  records: ResendRecord[];
  domainStatus: string;
  testedAt: string;
  testError: string;
  checkNote: string;
};

export function siteDomain(baseUrl = process.env.APP_BASE_URL || "") {
  try {
    return new URL(baseUrl).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

export function resendDefaults(input: { domain?: string; fromName?: string } = {}): ResendConfig {
  const domain = input.domain || "";
  return {
    apiKey: "",
    accessToken: "",
    refreshToken: "",
    tokenExpiresAt: "",
    grantedScope: "",
    domain,
    domainId: "",
    fromName: input.fromName || "",
    fromEmail: domain ? `notifications@${domain}` : "",
    records: [],
    domainStatus: "",
    testedAt: "",
    testError: "",
    checkNote: "",
  };
}

export function readResendConfig(raw: string | null, fallback: { domain?: string; fromName?: string } = {}): ResendConfig {
  const base = resendDefaults(fallback);
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw) as Partial<ResendConfig>;
    const domain = typeof parsed.domain === "string" && parsed.domain ? parsed.domain : base.domain;
    const records = Array.isArray(parsed.records) ? parsed.records.flatMap(readRecord) : [];
    return {
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      accessToken: typeof parsed.accessToken === "string" ? parsed.accessToken : "",
      refreshToken: typeof parsed.refreshToken === "string" ? parsed.refreshToken : "",
      tokenExpiresAt: typeof parsed.tokenExpiresAt === "string" ? parsed.tokenExpiresAt : "",
      grantedScope: typeof parsed.grantedScope === "string" ? parsed.grantedScope : "",
      domain,
      domainId: typeof parsed.domainId === "string" ? parsed.domainId : "",
      fromName: typeof parsed.fromName === "string" && parsed.fromName ? parsed.fromName : base.fromName,
      fromEmail: typeof parsed.fromEmail === "string" && parsed.fromEmail ? parsed.fromEmail : (domain ? `notifications@${domain}` : ""),
      records,
      domainStatus: typeof parsed.domainStatus === "string" ? parsed.domainStatus : "",
      testedAt: typeof parsed.testedAt === "string" ? parsed.testedAt : "",
      testError: typeof parsed.testError === "string" ? parsed.testError : "",
      checkNote: typeof parsed.checkNote === "string" ? parsed.checkNote : "",
    };
  } catch {
    return base;
  }
}

function readRecord(value: unknown): ResendRecord[] {
  if (!value || typeof value !== "object") return [];
  const row = value as Partial<ResendRecord>;
  if (typeof row.type !== "string" || typeof row.name !== "string" || typeof row.value !== "string") return [];
  return [{ type: row.type, name: row.name, value: row.value, status: typeof row.status === "string" ? row.status : "" }];
}

export function resendKeyHint(key: string) {
  return key.length >= 4 ? key.slice(-4) : "";
}

export function optionalResendKey(value: string, current: string) {
  const text = value.trim();
  if (!text) return current;
  if (!text.startsWith("re_") || /\s/.test(text)) throw new Error("That API key does not look like a Resend key.");
  return text;
}

export function requiredResendKey(value: string, current: string) {
  const key = optionalResendKey(value, current);
  if (!key) throw new Error("Paste a Resend API key.");
  return key;
}

export function resendDomain(value: string) {
  const domain = value.trim().toLowerCase().replace(/\.$/, "");
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain) || domain.includes("..")) throw new Error("The sending domain has to be a domain name, such as example.com.");
  return domain;
}

export function resendFromName(value: string, fallback: string) {
  const name = value.replace(/\s+/g, " ").trim() || fallback.replace(/\s+/g, " ").trim();
  if (!name || name.length > 80 || /[<>]/.test(name)) throw new Error("The from name has to be 80 characters or fewer.");
  return name;
}

export function resendFromEmail(value: string, domain: string) {
  const email = value.trim().toLowerCase();
  const host = email.split("@")[1] || "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || (host !== domain && !host.endsWith(`.${domain}`))) {
    throw new Error("The from address has to be a mailbox on the sending domain.");
  }
  return email;
}

export function sameResendDomain(next: string, previous: string) {
  return next === previous;
}

export function resendConnected(config: Pick<ResendConfig, "accessToken" | "refreshToken">) {
  return Boolean(config.accessToken || config.refreshToken);
}

export function resendGrantLabel(scope: string) {
  const parts = scope.split(/\s+/);
  if (parts.includes("full_access")) return "full access";
  if (parts.includes("emails:send")) return "sending only";
  return "";
}

export function resendReady(config: { apiKey?: string; accessToken?: string; refreshToken?: string; fromEmail: string; fromName: string; domainStatus: string }) {
  return Boolean((config.apiKey || config.accessToken || config.refreshToken) && config.fromEmail && config.fromName && config.domainStatus === "verified");
}

export function resendSetupMethod(config: Pick<ResendConfig, "apiKey" | "accessToken" | "refreshToken">, requested = ""): "connect" | "api" {
  if (requested === "api" || requested === "connect") return requested;
  if (config.apiKey && !resendConnected(config)) return "api" as const;
  return "connect" as const;
}

export function resendSetupLock(method: "connect" | "api", config: Pick<ResendConfig, "apiKey" | "accessToken" | "refreshToken">) {
  if (method === "api" && resendConnected(config)) return "Resend Connect is connected. Disconnect it before using an API key.";
  if (method === "connect" && config.apiKey && !resendConnected(config)) return "An API key is connected. Remove the key before using Resend Connect.";
  return "";
}

export function resendTestReady(config: Pick<ResendConfig, "apiKey" | "accessToken" | "refreshToken" | "grantedScope" | "domain" | "fromName" | "fromEmail" | "domainId" | "domainStatus">, method: "connect" | "api") {
  const credential = method === "api" ? Boolean(config.apiKey) : resendConnected(config) && resendGrantLabel(config.grantedScope) === "full access";
  return Boolean(credential && config.domain && config.fromName && config.fromEmail && config.domainId && config.domainStatus === "verified");
}

export function resendDnsStanding(config: Pick<ResendConfig, "domainStatus" | "records">) {
  if (config.domainStatus === "verified") return "Resend has verified this domain.";
  if (config.records.length) return "Resend is waiting for these DNS records.";
  return "No DNS records yet.";
}

export function resendTestStanding(config: Pick<ResendConfig, "testedAt" | "testError">) {
  if (config.testError) return config.testError;
  if (config.testedAt) return "A test message was sent to you.";
  return "No test has been sent.";
}

export function resendCheckSummary(before: ResendRecord[], after: { status: string; records: ResendRecord[] }) {
  if (after.status === "verified") return "Checked. Resend has verified this domain.";
  const changed = after.records.filter((record) => {
    const previous = before.find((item) => item.type === record.type && item.name === record.name);
    return !previous || previous.status !== record.status;
  });
  if (before.length && changed.length === 0) {
    const waiting = after.records.filter((record) => record.status !== "verified").length;
    if (waiting) return `Resend checked this domain. ${waiting} ${waiting === 1 ? "record is" : "records are"} still waiting.`;
    return "Resend checked this domain. Nothing changed.";
  }
  if (changed.length) return `Resend checked this domain. ${changed.length} ${changed.length === 1 ? "record changed" : "records changed"}.`;
  return "Resend checked this domain.";
}

export function resendStatus(config: Pick<ResendConfig, "domainStatus" | "testedAt" | "testError" | "records">) {
  if (config.testError) return config.testError;
  if (config.testedAt) return "A test message was sent to you.";
  if (config.domainStatus === "verified") return "Resend has verified this domain.";
  if (config.records.length) return "Resend is waiting for these DNS records.";
  return "No test has been sent.";
}

export function parseResendDomain(body: unknown) {
  const row = body && typeof body === "object" ? body as Record<string, unknown> : null;
  if (!row || typeof row.id !== "string") throw new Error("Resend did not return this domain.");
  const records = Array.isArray(row.records) ? row.records.flatMap(parseApiRecord) : [];
  return {
    id: row.id,
    name: typeof row.name === "string" ? row.name : "",
    status: typeof row.status === "string" ? row.status : "",
    records,
  };
}

function parseApiRecord(value: unknown): ResendRecord[] {
  if (!value || typeof value !== "object") return [];
  const row = value as Record<string, unknown>;
  const type = typeof row.type === "string" ? row.type : "";
  const name = typeof row.name === "string" ? row.name : "";
  const rawValue = typeof row.value === "string" ? row.value : "";
  if (!type || !name || !rawValue) return [];
  const priority = typeof row.priority === "number" ? ` (priority ${row.priority})` : "";
  const status = typeof row.status === "string" ? row.status.replaceAll("_", " ") : "";
  return [{ type, name, value: `${rawValue}${priority}`, status }];
}

export function resendErrorMessage(status: number, body: unknown) {
  const row = body && typeof body === "object" ? body as Record<string, unknown> : null;
  const message = typeof row?.message === "string" ? row.message.trim() : "";
  const name = typeof row?.name === "string" ? row.name : "";
  if (name === "restricted_api_key" || /only send emails/i.test(message)) {
    return "That key can send email. Get DNS records and Check DNS need a full access key.";
  }
  if (status === 401 || status === 403) return "Resend refused that API key. Remove it and paste the key from Resend.";
  if (message) return message.slice(0, 240);
  return "Resend could not complete that request.";
}

export function findResendDomainId(body: unknown, domain: string) {
  const row = body && typeof body === "object" ? body as Record<string, unknown> : null;
  const data = Array.isArray(row?.data) ? row.data : [];
  for (const item of data) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (record.name === domain && typeof record.id === "string") return record.id;
  }
  return "";
}
