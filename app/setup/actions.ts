"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { clearDatabaseLogin, databaseConfigured, databaseLocked, databaseLoginError, readDatabaseForm, testDatabase, useDatabase, type DatabaseLogin } from "@/lib/database-config";
import { closePool } from "@/lib/data/db";
import { OperationError } from "@/lib/data/operations";
import { issueSession, sessionCookie, sessionCookieOptions } from "@/lib/session";
import { clearStaffReady, createFirstStaff, databaseHasNoTables, databasePasswordMatches, siteHasStaff } from "@/lib/setup";
import { resetInstalledDatabase, startInstalledDatabase } from "@/lib/setup-boot";
import { applyPendingRestore, discardPendingRestore, restoreProofMatches, stageBackupUpload } from "@/lib/setup-restore";
import { clearSetupProof, issueSetupProof, SETUP_PROOF_COOKIE, setupProofMatches } from "@/lib/setup-proof";
import { installStarterSite, siteIsStarterOrigin } from "@/lib/starter-source";

const RESTORE_PROOF = "sw-restore-proof";

function setupError(error: unknown, fallback: string) {
  const message = error instanceof OperationError || error instanceof Error ? error.message : fallback;
  redirect(`/?error=${encodeURIComponent(message)}`);
}

function proofCookie(value: string, maxAge: number) {
  return {
    name: RESTORE_PROOF,
    value,
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: (process.env.APP_BASE_URL || "").startsWith("https://"),
      path: "/",
      maxAge,
    },
  };
}

async function staffAlready() {
  try {
    return await siteHasStaff();
  } catch {
    return false;
  }
}

async function refuseFinishedSetup() {
  if (await staffAlready()) redirect("/?error=" + encodeURIComponent("This site already has a staff account."));
  if (databaseLocked() || await currentLoginWorks()) redirect("/?error=" + encodeURIComponent("This site already has a database login."));
}

function proofOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: (process.env.APP_BASE_URL || "").startsWith("https://"),
    path: "/",
    maxAge,
  };
}

async function rememberBrowser() {
  const jar = await cookies();
  jar.set(SETUP_PROOF_COOKIE, issueSetupProof(), proofOptions(60 * 60));
}

async function forgetBrowser() {
  clearSetupProof();
  const jar = await cookies();
  jar.set(SETUP_PROOF_COOKIE, "", proofOptions(0));
}

function savedLoginMatches(login: DatabaseLogin) {
  if (databaseLoginError(login)) return false;
  if (login.host !== (process.env.DATABASE_HOST || "")) return false;
  if (login.port !== (process.env.DATABASE_PORT || "")) return false;
  if (login.database !== (process.env.DATABASE_NAME || "")) return false;
  if (login.user !== (process.env.DATABASE_USER || "")) return false;
  return databasePasswordMatches(login.password);
}

async function releaseSavedLogin() {
  try {
    clearDatabaseLogin();
  } catch {
    /* a locked login stays */
  }
  await forgetBrowser();
  await closePool();
  resetInstalledDatabase();
  clearStaffReady();
}

export async function connectDatabaseAction(form: FormData) {
  if (await staffAlready()) redirect("/?error=" + encodeURIComponent("This site already has a staff account."));
  const login = readDatabaseForm(form);
  const format = databaseLoginError(login);
  if (format) redirect("/?error=" + encodeURIComponent(format));
  if (databaseLocked() || await currentLoginWorks()) {
    if (!savedLoginMatches(login)) redirect("/?error=" + encodeURIComponent("The database refused that login."));
    await rememberBrowser();
    redirect("/");
  }
  try {
    await useDatabase(login);
    if (!(await databaseHasNoTables())) throw new OperationError("That database already has tables.");
    if (!siteIsStarterOrigin()) await installStarterSite();
    clearStaffReady();
    resetInstalledDatabase();
    await startInstalledDatabase();
    await rememberBrowser();
  } catch (error) {
    await releaseSavedLogin();
    setupError(error, "The database could not be reached.");
  }
  redirect("/");
}

export async function stageRestoreAction(form: FormData) {
  await refuseFinishedSetup();
  if (!(await databaseReady(form))) return;
  const file = form.get("backup");
  if (!(file instanceof File) || file.size < 1) {
    await releaseSavedLogin();
    redirect("/?error=" + encodeURIComponent("Choose the whole backup zip."));
  }
  try {
    if (!(await databaseHasNoTables())) throw new OperationError("That database already has tables.");
    const staged = await stageBackupUpload(Buffer.from(await file.arrayBuffer()));
    const jar = await cookies();
    const proof = proofCookie(staged.id, 60 * 30);
    jar.set(proof.name, proof.value, proof.options);
    redirect(`/?pending=${staged.id}`);
  } catch (error) {
    await releaseSavedLogin();
    setupError(error, "That backup could not be read.");
  }
}

async function currentLoginWorks() {
  if (!databaseConfigured()) return false;
  try {
    await testDatabase({
      host: process.env.DATABASE_HOST || "127.0.0.1",
      port: process.env.DATABASE_PORT || "3306",
      database: process.env.DATABASE_NAME || "",
      user: process.env.DATABASE_USER || "",
      password: process.env.DATABASE_PASSWORD || "",
    });
    return true;
  } catch {
    return false;
  }
}

async function databaseReady(form: FormData) {
  if (await currentLoginWorks()) return true;
  if (databaseLocked()) {
    setupError(new Error("The database could not be reached."), "The database could not be reached.");
    return false;
  }
  try {
    await useDatabase(readDatabaseForm(form));
    return true;
  } catch (error) {
    setupError(error, "The database could not be reached.");
    return false;
  }
}

async function clearRestoreProof() {
  const jar = await cookies();
  const proof = proofCookie("", 0);
  jar.set(proof.name, proof.value, proof.options);
}

export async function confirmRestoreAction(form: FormData) {
  if (await staffAlready()) redirect("/?error=" + encodeURIComponent("This site already has a staff account."));
  const id = String(form.get("id") || "");
  const jar = await cookies();
  if (!restoreProofMatches(jar.get(RESTORE_PROOF)?.value || "", id)) {
    redirect("/?error=" + encodeURIComponent("That backup could not be restored."));
  }
  let code = false;
  try {
    const restored = await applyPendingRestore(id);
    code = restored.code;
    clearStaffReady();
    resetInstalledDatabase();
    await startInstalledDatabase();
  } catch (error) {
    setupError(error, "That backup could not be restored.");
  }
  await clearRestoreProof();
  if (!(await staffAlready())) await rememberBrowser();
  await finishRestore(code);
}

export async function cancelRestoreAction(form: FormData) {
  const id = String(form.get("id") || "");
  try {
    discardPendingRestore(id);
  } catch {
    await clearRestoreProof();
    redirect("/");
  }
  if (!(await staffAlready())) await releaseSavedLogin();
  await clearRestoreProof();
  redirect("/");
}

export async function backToSetupChoiceAction() {
  if (databaseLocked()) redirect("/?error=" + encodeURIComponent("This site already has a database login."));
  try {
    if (await siteHasStaff()) redirect("/");
  } catch {
    clearStaffReady();
  }
  const jar = await cookies();
  if (!setupProofMatches(jar.get(SETUP_PROOF_COOKIE)?.value)) {
    redirect("/?error=" + encodeURIComponent("This browser did not connect the database."));
  }
  await releaseSavedLogin();
  redirect("/");
}

export async function createFirstAccountAction(form: FormData) {
  if (await staffAlready()) redirect("/?error=" + encodeURIComponent("This site already has a staff account."));
  const jar = await cookies();
  if (!setupProofMatches(jar.get(SETUP_PROOF_COOKIE)?.value)) {
    redirect("/?error=" + encodeURIComponent("This browser did not connect the database."));
  }
  let personId = "";
  try {
    personId = await createFirstStaff({
      name: String(form.get("name") || ""),
      email: String(form.get("email") || ""),
      password: String(form.get("password") || ""),
      confirm: String(form.get("confirm") || ""),
    });
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "The account could not be created.";
    redirect(`/?error=${encodeURIComponent(message)}`);
  }
  await forgetBrowser();
  const sessionJar = await cookies();
  sessionJar.set(sessionCookie, await issueSession(personId), sessionCookieOptions());
  redirect("/admin/start");
}

export async function restoreSetupAction() {
  if (await staffAlready()) redirect("/?error=" + encodeURIComponent("This site already has a staff account."));
  redirect("/?error=" + encodeURIComponent("Choose the whole backup zip."));
}

async function finishRestore(code: boolean) {
  if (code) redirect("/?restart=1");
  if (await siteHasStaff()) redirect("/login");
  redirect("/?restored=1");
}
