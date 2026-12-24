import { getSetting, recordAudit } from "@/lib/data/operations";
import { getSecretSetting, setSecretSetting } from "@/lib/secret-settings";
import { readSiteName } from "@/lib/site-info";
import {
  findResendDomainId,
  parseResendDomain,
  readResendConfig,
  resendErrorMessage,
  siteDomain,
  type ResendConfig,
} from "@/lib/resend";
import {
  readResendToken,
  resendClientId,
  resendOauthFailure,
  resendRedirectUri,
  resendSiteBase,
  resendTokenExpired,
  resendTokenExpiry,
} from "@/lib/resend-oauth";

const KEY = "resend";

export async function loadResendConfig() {
  const [raw, siteName] = await Promise.all([getSecretSetting(KEY), getSetting("site_name")]);
  return readResendConfig(raw, { domain: siteDomain(), fromName: readSiteName(siteName) });
}

export async function storeResendConfig(input: { actorId: string; action: string; config: ResendConfig }) {
  await setSecretSetting(KEY, JSON.stringify(input.config));
  await recordAudit({
    actorId: input.actorId,
    action: input.action,
    targetType: "site",
    targetId: "resend",
    result: "ok",
    detail: { domain: input.config.domain, domainStatus: input.config.domainStatus, testedAt: input.config.testedAt },
  });
}

let tokenChain: Promise<unknown> = Promise.resolve();

function oneTokenAtATime<T>(run: () => Promise<T>) {
  const next = tokenChain.then(run, run);
  tokenChain = next.then(() => undefined, () => undefined);
  return next;
}

async function resendForm(path: string, body: URLSearchParams) {
  let response: Response;
  try {
    response = await fetch(`https://api.resend.com${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error("Resend could not be reached.");
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(resendOauthFailure(payload));
    const code = payload && typeof payload === "object" ? (payload as { error?: string }).error : "";
    if (code === "invalid_grant") error.name = "ResendGrantError";
    throw error;
  }
  return payload;
}

export async function exchangeResendCode(code: string, verifier: string) {
  const base = resendSiteBase();
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: resendClientId(base),
    code,
    redirect_uri: resendRedirectUri(base),
    code_verifier: verifier,
  });
  return readResendToken(await resendForm("/oauth/token", body));
}

export async function revokeResendGrant(refreshToken: string) {
  if (!refreshToken) return;
  const base = resendSiteBase();
  const body = new URLSearchParams({
    client_id: resendClientId(base),
    token: refreshToken,
    token_type_hint: "refresh_token",
  });
  try {
    await resendForm("/oauth/revoke", body);
  } catch {
    return;
  }
}

async function refreshResendGrant(refreshToken: string) {
  const base = resendSiteBase();
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: resendClientId(base),
    refresh_token: refreshToken,
  });
  return readResendToken(await resendForm("/oauth/token", body));
}

export async function resendBearer(config: ResendConfig) {
  if (config.accessToken && !resendTokenExpired(config.tokenExpiresAt)) return config.accessToken;
  if (!config.refreshToken) {
    if (config.apiKey) return config.apiKey;
    throw new Error("Connect with Resend before this step.");
  }
  return oneTokenAtATime(async () => {
    const fresh = await loadResendConfig();
    if (fresh.accessToken && !resendTokenExpired(fresh.tokenExpiresAt)) {
      config.accessToken = fresh.accessToken;
      config.refreshToken = fresh.refreshToken;
      config.tokenExpiresAt = fresh.tokenExpiresAt;
      config.grantedScope = fresh.grantedScope;
      return fresh.accessToken;
    }
    try {
      const token = await refreshResendGrant(fresh.refreshToken);
      config.accessToken = token.accessToken;
      config.refreshToken = token.refreshToken;
      config.tokenExpiresAt = resendTokenExpiry(token.expiresIn);
      config.grantedScope = token.scope || fresh.grantedScope;
    } catch (error) {
      if (error instanceof Error && error.name === "ResendGrantError") {
        config.accessToken = "";
        config.refreshToken = "";
        config.tokenExpiresAt = "";
        config.grantedScope = "";
        await setSecretSetting(KEY, JSON.stringify({ ...fresh, accessToken: "", refreshToken: "", tokenExpiresAt: "", grantedScope: "" }));
      }
      throw error;
    }
    await setSecretSetting(KEY, JSON.stringify({
      ...fresh,
      accessToken: config.accessToken,
      refreshToken: config.refreshToken,
      tokenExpiresAt: config.tokenExpiresAt,
      grantedScope: config.grantedScope,
    }));
    return config.accessToken;
  });
}

async function resendRequest(key: string, path: string, method: "GET" | "POST" | "DELETE", body?: unknown) {
  let response: Response;
  try {
    response = await fetch(`https://api.resend.com${path}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error("Resend could not be reached.");
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(resendErrorMessage(response.status, payload));
  return payload;
}

export async function resendDomainDetails(key: string, domain: string, domainId: string) {
  let id = domainId;
  if (id) {
    const current = parseResendDomain(await resendRequest(key, `/domains/${id}`, "GET"));
    if (current.name === domain) return current;
  }
  id = findResendDomainId(await resendRequest(key, "/domains", "GET"), domain);
  if (!id) {
    const created = parseResendDomain(await resendRequest(key, "/domains", "POST", { name: domain }));
    id = created.id;
  }
  return parseResendDomain(await resendRequest(key, `/domains/${id}`, "GET"));
}

export async function resendDomainList(key: string) {
  const body = await resendRequest(key, "/domains?limit=100", "GET");
  const row = body && typeof body === "object" ? body as Record<string, unknown> : null;
  const data = Array.isArray(row?.data) ? row.data : [];
  return data.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    if (typeof record.id !== "string" || typeof record.name !== "string") return [];
    return [{ id: record.id, name: record.name.toLowerCase() }];
  });
}

export async function resendRemoveDomain(key: string, domainId: string) {
  let response: Response;
  try {
    response = await fetch(`https://api.resend.com/domains/${domainId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error("Resend could not be reached.");
  }
  if (response.status === 404) return;
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(resendErrorMessage(response.status, payload));
}

export async function resendCheckDomain(key: string, domainId: string) {
  await resendRequest(key, `/domains/${domainId}/verify`, "POST", {});
  return parseResendDomain(await resendRequest(key, `/domains/${domainId}`, "GET"));
}

export async function resendSendTest(key: string, message: { from: string; to: string }) {
  await resendRequest(key, "/emails", "POST", {
    from: message.from,
    to: [message.to],
    subject: "Test from Resend",
    text: "This is the test from Resend. This domain can send.",
  });
}

export async function resendSendHtml(key: string, message: { from: string; to: string; subject: string; html: string }) {
  const payload = await resendRequest(key, "/emails", "POST", {
    from: message.from,
    to: [message.to],
    subject: message.subject,
    html: message.html,
  });
  const row = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
  return typeof row.id === "string" ? row.id : "";
}

export async function resendCreateWebhook(key: string, endpoint: string) {
  const payload = await resendRequest(key, "/webhooks", "POST", {
    endpoint,
    events: ["email.delivered", "email.bounced", "email.complained"],
  });
  const row = payload && typeof payload === "object" ? payload as Record<string, unknown> : {};
  const id = typeof row.id === "string" ? row.id : "";
  const secret = typeof row.signing_secret === "string" ? row.signing_secret : "";
  if (!id || !secret) throw new Error("Resend did not return a webhook.");
  return { id, secret };
}
