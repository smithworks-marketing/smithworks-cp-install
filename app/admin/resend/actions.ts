"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { loadResendConfig, resendBearer, resendCheckDomain, resendDomainDetails, resendSendTest, revokeResendGrant, storeResendConfig } from "@/lib/data/resend";
import { assertExtensionEnabled, assertExtensionSet } from "@/lib/extension-state";
import {
  optionalResendKey,
  resendCheckSummary,
  resendDomain,
  resendFromEmail,
  resendFromName,
  resendSetupLock,
  resendTestReady,
  sameResendDomain,
  type ResendConfig,
} from "@/lib/resend";
import { resendAuthorizeUrl, resendOauthCookie, resendPkce, resendSiteBase, writeResendOauthCookie } from "@/lib/resend-oauth";
import { requireStaff } from "@/lib/session";
import { siteContactError } from "@/lib/site-info";
import { loadSiteContact } from "@/lib/site-tokens";

function methodOf(form?: FormData) {
  return String(form?.get("method") || "") === "api" ? "api" as const : "connect" as const;
}

function fail(error: unknown, method: "connect" | "api" = "connect"): never {
  const message = error instanceof Error ? error.message : "Resend could not be saved.";
  redirect(`/admin/extensions/resend?method=${method}&error=${encodeURIComponent(message)}`);
}

function finish(form: FormData, focus: "address" | "dns" | "test" | "key") {
  const method = methodOf(form);
  redirect(`/admin/extensions/resend?method=${method}&focus=${focus}&at=${Date.now()}#${focus}`);
}

function assertTab(method: "connect" | "api", current: ResendConfig) {
  const locked = resendSetupLock(method, current);
  if (locked) throw new Error(locked);
}

async function draft(form: FormData) {
  const { person } = await requireStaff();
  await assertExtensionSet(person.id, "resend", "configure");
  await assertExtensionEnabled("resend");
  const current = await loadResendConfig();
  const method = methodOf(form);
  assertTab(method, current);
  const domain = resendDomain(String(form.get("domain") || ""));
  const key = optionalResendKey(String(form.get("resendKey") || ""), current.apiKey);
  const changed = !sameResendDomain(domain, current.domain);
  const config: ResendConfig = {
    ...current,
    apiKey: key,
    domain,
    domainId: changed ? "" : current.domainId,
    fromName: resendFromName(String(form.get("fromName") || ""), current.fromName),
    fromEmail: resendFromEmail(String(form.get("fromEmail") || ""), domain),
    records: changed ? [] : current.records,
    domainStatus: changed ? "" : current.domainStatus,
    testedAt: changed ? "" : current.testedAt,
    testError: changed ? "" : current.testError,
    checkNote: changed ? "" : current.checkNote,
  };
  return { person, config, method };
}

export async function connectResendAction() {
  let url = "";
  try {
    const { person } = await requireStaff();
    await assertExtensionSet(person.id, "resend", "configure");
    await assertExtensionEnabled("resend");
    assertTab("connect", await loadResendConfig());
    const base = resendSiteBase();
    const pkce = resendPkce();
    const jar = await cookies();
    jar.set(resendOauthCookie, writeResendOauthCookie(pkce.state, pkce.verifier), {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 600,
    });
    url = resendAuthorizeUrl(base, { state: pkce.state, challenge: pkce.challenge });
  } catch (error) {
    fail(error);
  }
  redirect(url);
}

export async function disconnectResendAction() {
  try {
    const { person } = await requireStaff();
    await assertExtensionSet(person.id, "resend", "configure");
    const current = await loadResendConfig();
    await revokeResendGrant(current.refreshToken);
    await storeResendConfig({
      actorId: person.id,
      action: "resend.disconnect",
      config: { ...current, accessToken: "", refreshToken: "", tokenExpiresAt: "", grantedScope: "" },
    });
  } catch (error) {
    fail(error);
  }
  redirect("/admin/extensions/resend");
}

export async function saveResendAction(form: FormData) {
  try {
    const { person, config } = await draft(form);
    await storeResendConfig({ actorId: person.id, action: "resend.save", config });
  } catch (error) {
    fail(error, methodOf(form));
  }
  finish(form, "address");
}

export async function removeResendKeyAction(form: FormData) {
  try {
    const { person } = await requireStaff();
    await assertExtensionSet(person.id, "resend", "configure");
    const current = await loadResendConfig();
    assertTab("api", current);
    await storeResendConfig({ actorId: person.id, action: "resend.key.remove", config: { ...current, apiKey: "" } });
  } catch (error) {
    fail(error, "api");
  }
  redirect("/admin/extensions/resend?method=api&focus=key#key");
}

export async function resendRecordsAction(form: FormData) {
  try {
    const { person, config, method } = await draft(form);
    if (method === "api" && !config.apiKey) throw new Error("Paste a Resend API key.");
    const token = await resendBearer(config);
    const domain = await resendDomainDetails(token, config.domain, config.domainId);
    config.domainId = domain.id || config.domainId;
    config.domainStatus = domain.status || config.domainStatus;
    config.records = domain.records.length ? domain.records : config.records;
    if (config.domainStatus !== "verified") config.checkNote = "";
    config.testError = "";
    await storeResendConfig({ actorId: person.id, action: "resend.records", config });
  } catch (error) {
    fail(error, methodOf(form));
  }
  finish(form, "dns");
}

export async function resendCheckAction(form: FormData) {
  try {
    const { person, config, method } = await draft(form);
    if (!config.domainId) throw new Error("Get DNS records before checking them.");
    if (method === "api" && !config.apiKey) throw new Error("Paste a Resend API key.");
    const token = await resendBearer(config);
    const before = config.records;
    const domain = await resendCheckDomain(token, config.domainId);
    config.domainStatus = domain.status;
    config.records = domain.records.length ? domain.records : config.records;
    config.checkNote = resendCheckSummary(before, { status: domain.status, records: config.records });
    config.testError = "";
    await storeResendConfig({ actorId: person.id, action: "resend.check", config });
  } catch (error) {
    fail(error, methodOf(form));
  }
  finish(form, "dns");
}

export async function resendTestAction(form: FormData) {
  const method = methodOf(form);
  try {
    const { person, config } = await draft(form);
    if (!resendTestReady(config, method)) throw new Error("Send test waits until the sign-in, the address, and a verified domain are in place.");
    const missing = siteContactError(await loadSiteContact());
    if (missing) throw new Error("Add the address, phone, and email on Site information before an email can send.");
    const token = await resendBearer(config);
    await resendSendTest(token, { from: `${config.fromName} <${config.fromEmail}>`, to: person.email });
    config.testedAt = new Date().toISOString();
    config.testError = "";
    config.domainStatus = "verified";
    await storeResendConfig({ actorId: person.id, action: "resend.test", config });
  } catch (error) {
    try {
      const { person, config } = await draft(form);
      config.testError = error instanceof Error ? error.message : "The test could not be sent.";
      await storeResendConfig({ actorId: person.id, action: "resend.test", config });
    } catch {
      fail(error, method);
    }
  }
  finish(form, "test");
}
