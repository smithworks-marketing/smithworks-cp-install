import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { signPayload, sessionSigningKey } from "@/lib/session-token";

export const resendOauthCookie = "swcp_resend_oauth";
const clientPath = "/resend/oauth-client";
const redirectPath = "/admin/resend/callback";

export function resendSiteBase(value = process.env.APP_BASE_URL || "") {
  const base = value.trim().replace(/\/$/, "");
  if (!base.startsWith("https://")) throw new Error("The site address has to start with https before Resend can sign in.");
  return base;
}

export function resendClientId(base: string) {
  return `${base}${clientPath}`;
}

export function resendRedirectUri(base: string) {
  return `${base}${redirectPath}`;
}

export function resendClientDocument(base: string) {
  const clientId = resendClientId(base);
  return {
    client_id: clientId,
    client_name: "Smithworks CP",
    client_uri: base,
    redirect_uris: [resendRedirectUri(base)],
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none",
    scope: "full_access",
  };
}

export function resendPkce() {
  const verifier = randomBytes(64).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const state = randomBytes(24).toString("base64url");
  return { verifier, challenge, state };
}

export function writeResendOauthCookie(state: string, verifier: string, now = Date.now()) {
  const exp = String(now + 10 * 60 * 1000);
  const payload = `${state}.${verifier}.${exp}`;
  return `${payload}.${signPayload(payload, sessionSigningKey())}`;
}

export function readResendOauthCookie(value: string | undefined, now = Date.now()) {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 4) return null;
  const [state, verifier, exp, signature] = parts;
  const payload = `${state}.${verifier}.${exp}`;
  const expected = signPayload(payload, sessionSigningKey());
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) return null;
  if (Number(exp) < now) return null;
  return { state, verifier };
}

export function resendAuthorizeUrl(base: string, input: { state: string; challenge: string }) {
  const url = new URL("https://api.resend.com/oauth/authorize");
  url.search = new URLSearchParams({
    client_id: resendClientId(base),
    response_type: "code",
    redirect_uri: resendRedirectUri(base),
    scope: "full_access",
    state: input.state,
    code_challenge: input.challenge,
    code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

export function readResendToken(body: unknown) {
  const row = body && typeof body === "object" ? body as Record<string, unknown> : null;
  const accessToken = typeof row?.access_token === "string" ? row.access_token : "";
  const refreshToken = typeof row?.refresh_token === "string" ? row.refresh_token : "";
  const expiresIn = typeof row?.expires_in === "number" ? row.expires_in : 900;
  const scope = typeof row?.scope === "string" ? row.scope : "";
  if (!accessToken || !refreshToken) throw new Error("Resend did not finish the sign-in.");
  return { accessToken, refreshToken, expiresIn, scope };
}

export function resendTokenExpiry(expiresIn: number, now = Date.now()) {
  return new Date(now + Math.max(expiresIn - 60, 30) * 1000).toISOString();
}

export function resendTokenExpired(expiresAt: string, now = Date.now()) {
  const time = Date.parse(expiresAt);
  return !Number.isFinite(time) || time <= now;
}

export function resendOauthFailure(body: unknown) {
  const row = body && typeof body === "object" ? body as Record<string, unknown> : null;
  const error = typeof row?.error === "string" ? row.error : "";
  const description = typeof row?.error_description === "string" ? row.error_description.trim() : "";
  if (error === "invalid_grant") return "Connect with Resend again. The sign-in expired.";
  if (description) return description.slice(0, 240);
  return "Resend could not finish the sign-in.";
}
