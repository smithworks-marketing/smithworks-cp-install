"use server";

import { redirect } from "next/navigation";
import fs from "node:fs";
import path from "node:path";
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from "@/lib/file-limit";
import { filesDirectory, removeStoredFile, storedFile } from "@/lib/files-storage";
import { assertExtensionEnabled } from "@/lib/extension-state";
import { closeAccessRequest } from "@/lib/login-access";
import { authorScope, pageMatchesAuthor } from "@/lib/author-scope";
import { AUTHOR_HANDED_MESSAGE, AUTHOR_TYPE_MESSAGE, HOMEPAGE_STAFF_MESSAGE, redirectUnlessAuthoredPage } from "@/lib/page-author";
import { defaultInvitationRole, invitationRoleChoices } from "@/lib/data/permissions";
import { requireStaff } from "@/lib/session";
import { sendInvitationEmail, sendPasswordResetEmail } from "@/lib/data/email-delivery";
import { inviteUrl, resetUrl } from "@/lib/invite-link";
import { sendMail } from "@/lib/mail";
import { cleanHtml } from "@/lib/html";
import { templateFromForm } from "@/lib/page-template";
import { bodyClassTokens, readPageDocument } from "@/lib/page-instances";
import { customHeightSaveError } from "@/lib/hero";
import { kindKeyOf } from "@/lib/content-kinds";
import { summaryFromForm } from "@/lib/page-summary";
import { templateIdsForKind } from "@/lib/data/content-kinds";
import { pageDocumentFromTemplate, getTemplate, starterInstances } from "@/lib/data/templates";
import { STARTER_IMAGE_NAMES } from "@/lib/page-starter";
import { clipScript, pageScriptMode } from "@/lib/page-scripts";
import { robotsValue } from "@/lib/robots";
import { scheduleInstant } from "@/lib/schedule";
import { isPublishRequiredMessage, pagePublishMissing, TITLE_SAVE_MESSAGE } from "@/lib/publish-required";
import { sanitizeSvg, svgSize } from "@/lib/svg-file";
import { brandAsset } from "@/lib/theme-brand";
import { uploadKind, uploadMime, type UploadKind } from "@/lib/upload-kind";
import { uploadBytesMatch } from "@/lib/upload-bytes";
import { formPropertiesReturn } from "@/lib/form-fields";
import { fontWeightFromBytes } from "@/lib/font-weight";
import { fontLoadKey } from "@/lib/fonts";
import { DEFAULT_THEME_KEY, themeFields, themeLabel, themePackageKeys } from "@/lib/theme-fields";
import { writeThemeCustomCss } from "@/lib/theme-files";
import { themeFontFiles } from "@/lib/theme-fonts";
import {
  archiveCompany,
  archivePage,
  OperationError,
  blockApiKeyByKey,
  saveApiKeyRoles,
  unblockApiKeyPerson,
  createCompany,
  createInvitation,
  highestRoleRank,
  deletePendingInvitation,
  unusedInvitationRecord,
  invitationLink,
  invitationRecord,
  clonePage,
  createPage,
  knownKindKey,
  deactivatePerson,
  deleteDeactivatedPerson,
  manageableCompanies,
  publishPage,
  schedulePage,
  personById,
  personInSystemGroup,
  purgePage,
  removeAlias,
  removePageAliases,
  restoreCompany,
  updateCompany,
  restorePage,
  revokeApiKey,
  saveThemeSettings,
  setHomepage,
  setSetting,
  scopeCompanyIds,
  saveSiteInformation,
  unpublishPage,
  updatePageDraft,
  activateTheme,
  ensureTheme,
  addAlias,
  saveManagedAlias,
  recordAudit,
  recordPageVersion,
  restorePageVersion,
  themeByKey,
  createPasswordReset,
  openPasswordReset,
  restorePerson,
  createGroup,
  addGroupMember,
  saveGroupRole,
  savePersonAccess,
  addGroupOrganization,
  renameGroup,
  getFileByName,
  listForms,
  createForm,
  updateForm,
  deleteForm,
  deleteSubmission,
  createProperty,
  updateProperty,
  deleteProperty,
  archiveProperty,
  restoreProperty,
  createDataTable,
  addDataRow,
  applyPageAddress,
  getPage,
  rollbackPage,
  rememberTags,
  pruneTags,
} from "@/lib/data/operations";
import { organizationSending, saveOrganizationSending } from "@/lib/data/ops/sending";
import { tagsFromForm } from "@/lib/page-tags";

function text(form: FormData, key: string) {
  return String(form.get(key) || "").trim();
}

function documentFromForm(form: FormData) {
  const raw = String(form.get("instancesJson") || "");
  if (!raw) return null;
  const heightError = customHeightSaveError(raw);
  if (heightError) throw new OperationError(heightError);
  const document = readPageDocument(raw);
  if (!document) return null;
  document.bodyClass = bodyClassTokens(text(form, "bodyClass") || document.bodyClass);
  return document;
}

async function starterImages() {
  const [hero, design, build, handoff, forms] = await Promise.all([
    getFileByName(STARTER_IMAGE_NAMES.hero),
    getFileByName(STARTER_IMAGE_NAMES.design),
    getFileByName(STARTER_IMAGE_NAMES.build),
    getFileByName(STARTER_IMAGE_NAMES.handoff),
    listForms(),
  ]);
  const contact = forms.find((item) => String(item.title).trim().toLowerCase() === "contact us")
    || forms.find((item) => /contact/i.test(String(item.title)));
  return {
    hero: hero ? String(hero.id) : "",
    design: design ? String(design.id) : "",
    build: build ? String(build.id) : "",
    handoff: handoff ? String(handoff.id) : "",
    formId: contact ? String(contact.id) : "",
  };
}

function peopleReturn(form: FormData, extra?: Record<string, string>) {
  const raw = text(form, "returnTo");
  const fallback = "/admin/people/list";
  if (!raw.startsWith("/admin/people/list") || raw.startsWith("//") || raw.includes("\\")) return extra ? `${fallback}?${new URLSearchParams(extra)}` : fallback;
  const url = new URL(raw, "https://cp.smithworks.marketing");
  if (url.pathname !== "/admin/people/list") return fallback;
  if (extra) for (const [key, value] of Object.entries(extra)) url.searchParams.set(key, value);
  return `${url.pathname}${url.search}`;
}

async function scriptFields(form: FormData): Promise<Record<string, string>> {
  if (!form.has("scriptMode")) return {};
  const { caps } = await requireStaff();
  if (!caps.has("scripts.approve")) return {};
  try {
    return {
      script_mode: pageScriptMode(text(form, "scriptMode")),
      header_scripts: clipScript(String(form.get("headerScripts") || "")),
      footer_scripts: clipScript(String(form.get("footerScripts") || "")),
    };
  } catch (error) {
    const id = text(form, "id");
    const message = error instanceof Error ? error.message : "Those scripts could not be saved.";
    redirect(`/admin/pages/${id}?error=${encodeURIComponent(message)}`);
  }
}

async function saveDraft(form: FormData, record: boolean) {
  const id = text(form, "id");
  try {
    const current = await getPage(id);
    const kind = form.has("kind") ? await knownKindKey(text(form, "kind")) : String(current?.kind_key || "page");
    await applyPageAddress(id, { title: text(form, "title"), kindKey: kind, requested: text(form, "slug") });
  } catch (error) {
    if (error instanceof OperationError) redirect(`/admin/pages/${id}?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  const author = await personById(text(form, "authorId"));
  let document: ReturnType<typeof documentFromForm> = null;
  try {
    document = documentFromForm(form);
  } catch (error) {
    if (error instanceof OperationError) redirect(`/admin/pages/${id}?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  await updatePageDraft(id, {
    title: text(form, "title"),
    body_html: cleanHtml(text(form, "body")),
    sections_json: document ? JSON.stringify(document) : JSON.stringify(templateFromForm(form)),
    ...(document ? { body_class: document.bodyClass } : {}),
    meta_description: text(form, "meta"),
    robots: robotsValue(form.has("noindex"), form.has("nofollow")),
    canonical_path: text(form, "canonical"),
    publish_at: scheduleInstant(text(form, "publishDate"), text(form, "publishTime")),
    unpublish_at: scheduleInstant(text(form, "unpublishDate"), text(form, "unpublishTime")),
    ...(author ? { author_id: author.id, author_name: author.name } : {}),
    ...(form.has("kind") ? { kind_key: await knownKindKey(text(form, "kind")) } : {}),
    ...(form.has("summaryTitle") ? { summary_json: JSON.stringify(summaryFromForm(form)) } : {}),
    ...(form.has("pageTags") ? { tags_json: JSON.stringify(await rememberTags(tagsFromForm(form))) } : {}),
    ...(await scriptFields(form)),
  });
  if (form.has("pageTags")) await pruneTags();
  if (form.get("menuForm")) {
    const { savePageMenuLink } = await import("@/lib/menu");
    try {
      await savePageMenuLink(id, {
        enabled: form.has("menuLink"),
        title: text(form, "menuLinkTitle"),
        menuId: text(form, "menuId"),
        parentId: text(form, "menuParent") || null,
        weight: Number(text(form, "menuWeight") || 0),
      });
    } catch (error) {
      if (error instanceof OperationError) redirect(`/admin/pages/${id}?error=${encodeURIComponent(error.message)}`);
      throw error;
    }
  }
  if (form.get("accessForm")) {
    const { savePageAccess } = await import("@/lib/menu");
    await savePageAccess(id, form.getAll("accessGroup").map((value) => String(value)));
  }
  if (record) await recordPageVersion(id, "saved");
}

export async function createPageAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.author")) throw new Error("You cannot create a draft.");
  const title = text(form, "title");
  if (!title) redirect("/admin/pages/new?error=Title%20is%20required");
  if (!(await personInSystemGroup(person.id, "staff")) && text(form, "slug").trim() === "/") {
    redirect(`/admin/pages/new?error=${encodeURIComponent(HOMEPAGE_STAFF_MESSAGE)}`);
  }
  let id = "";
  try {
    const kind = kindKeyOf(text(form, "kind")) || "page";
    const scope = await authorScope(person.id);
    if (!pageMatchesAuthor(scope, person.id, person.id, kind)) redirect(`/admin/pages/new?error=${encodeURIComponent(AUTHOR_TYPE_MESSAGE)}`);
    id = await createPage({
      contentType: text(form, "contentType") || "public",
      kindKey: kind,
      title,
      slug: text(form, "slug"),
      authorId: person.id,
      authorName: person.name,
      bodyHtml: "<p></p>",
    });
    const allowed = await templateIdsForKind(kind);
    const chosen = text(form, "templateId");
    const templateId = allowed.includes(chosen) ? chosen : allowed[0];
    if (!templateId) throw new OperationError("Choose a template for this type.");
    const template = await getTemplate(templateId);
    const document = template
      ? pageDocumentFromTemplate(template.instances, template.body_class)
      : { v: 2 as const, bodyClass: "", instances: starterInstances(await starterImages()) };
    await updatePageDraft(id, {
      sections_json: JSON.stringify(document),
      body_class: document.bodyClass,
      ...(template ? { template_id: template.id, ...(template.summary_json ? { summary_json: String(template.summary_json) } : {}) } : {}),
    });
  } catch (error) {
    if (error instanceof OperationError) redirect(`/admin/pages/new?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect(`/admin/pages/${id}`);
}

async function runPageAction(form: FormData, action: string) {
  const { person, caps } = await requireStaff();
  const id = text(form, "id");
  const gate = id ? await redirectUnlessAuthoredPage(person.id, id) : null;
  const staffGroup = gate ? gate.staffGroup : await personInSystemGroup(person.id, "staff");
  if (!staffGroup && text(form, "slug").trim() === "/") {
    redirect(`/admin/pages/${id}?error=${encodeURIComponent(HOMEPAGE_STAFF_MESSAGE)}`);
  }
  if (action === "homepage" && !staffGroup) {
    redirect(`/admin/pages/${id}?error=${encodeURIComponent(HOMEPAGE_STAFF_MESSAGE)}`);
  }
  if ((action === "archive" || action === "unpublish") && Number(gate?.page?.is_homepage) && !staffGroup) {
    redirect(`/admin/pages/${id}?error=${encodeURIComponent(HOMEPAGE_STAFF_MESSAGE)}`);
  }
  if (action === "purge") {
    if (!caps.has("records.purge")) throw new Error("You cannot purge records.");
    try {
      await purgePage(id, person.id);
    } catch (error) {
      if (error instanceof OperationError) {
        const back = text(form, "returnTo");
        const target = back.startsWith("/") && !back.startsWith("//") && !back.includes("?") ? back : `/admin/pages/${id}`;
        redirect(`${target}?error=${encodeURIComponent(error.message)}`);
      }
      throw error;
    }
    redirect("/admin/pages");
  }
  if (action === "publish") {
    if (!caps.has("pages.publish") && !caps.has("pages.author")) throw new Error("You cannot publish.");
    await saveDraft(form, false);
    if (text(form, "publishDate")) {
      const page = await getPage(id);
      const missing = page ? await pagePublishMissing(page) : [];
      if (missing[0]) {
        await updatePageDraft(id, { publish_at: "" });
        redirect(`/admin/pages/${id}?error=${encodeURIComponent(missing[0].message)}&need=${encodeURIComponent(missing[0].need)}`);
      }
      await recordPageVersion(id, "saved");
    } else {
      try {
        await publishPage(id, person.id);
      } catch (error) {
        if (error instanceof OperationError) {
          const page = await getPage(id);
          const missing = page ? await pagePublishMissing(page) : [];
          const need = missing[0] ? `&need=${encodeURIComponent(missing[0].need)}` : "";
          redirect(`/admin/pages/${id}?error=${encodeURIComponent(error.message)}${need}`);
        }
        throw error;
      }
    }
  } else if (action === "unpublish") {
    if (!caps.has("pages.publish") && !caps.has("pages.author")) throw new Error("You cannot unpublish.");
    if (text(form, "unpublishDate")) {
      await saveDraft(form, false);
      await recordPageVersion(id, "saved");
    } else {
      await unpublishPage(id, person.id);
    }
    const back = text(form, "returnTo");
    if (back.startsWith("/") && !back.startsWith("//") && !back.includes("?")) redirect(back);
  } else if (action === "archive") {
    await archivePage(id, person.id);
    redirect("/admin/pages");
  } else if (action === "restore") {
    await restorePage(id, person.id);
  } else if (action === "homepage") {
    if (!caps.has("pages.publish")) throw new Error("You cannot choose the homepage.");
    await setHomepage(id);
  } else if (action === "alias") {
    await addAlias(id, text(form, "alias"));
  } else if (action === "remove-alias") {
    await removeAlias(text(form, "aliasId"));
  } else {
    if (!caps.has("pages.draft") && !caps.has("pages.author")) throw new Error("You cannot edit drafts.");
    await saveDraft(form, true);
    if (!text(form, "title")) {
      redirect(`/admin/pages/${id}?error=${encodeURIComponent(TITLE_SAVE_MESSAGE)}&need=title&check=save`);
    }
  }
  const nextAuthor = text(form, "authorId");
  if (gate && !gate.openContent && nextAuthor && nextAuthor !== person.id) {
    redirect(`/admin/pages?notice=${encodeURIComponent(AUTHOR_HANDED_MESSAGE)}`);
  }
  redirect(`/admin/pages/${id}`);
}

export async function savePageAction(form: FormData) {
  await runPageAction(form, text(form, "action") || "save");
}

export async function clonePageFormAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot clone a page.");
  const sourceId = text(form, "id");
  await redirectUnlessAuthoredPage(person.id, sourceId);
  let id = "";
  try {
    id = await clonePage(sourceId, person.id, person.name);
  } catch (error) {
    if (error instanceof OperationError) redirect(`/admin/pages/${sourceId}?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect(`/admin/pages/${id}`);
}

export async function publishPageFormAction(form: FormData) {
  await runPageAction(form, "publish");
}

export async function unpublishPageFormAction(form: FormData) {
  await runPageAction(form, "unpublish");
}

export async function pageStatusAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.publish") && !caps.has("pages.author")) throw new Error("You cannot publish.");
  const id = text(form, "id");
  const gate = await redirectUnlessAuthoredPage(person.id, id);
  const published = text(form, "status") === "published";
  if (published && Number(gate.page?.is_homepage) && !gate.staffGroup) {
    redirect(`/admin/pages?error=${encodeURIComponent(HOMEPAGE_STAFF_MESSAGE)}`);
  }
  try {
    if (text(form, "choice") === "schedule") {
      const when = scheduleInstant(text(form, "date"), text(form, "time"));
      if (!when) throw new OperationError("Choose a date.");
      await schedulePage(id, published ? { unpublishAt: when } : { publishAt: when }, person.id);
    } else if (published) {
      await unpublishPage(id, person.id);
    } else {
      await publishPage(id, person.id);
    }
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not update that page";
    if (error instanceof OperationError && isPublishRequiredMessage(message)) {
      const page = await getPage(id);
      const missing = page ? await pagePublishMissing(page) : [];
      const need = missing[0] ? `&need=${encodeURIComponent(missing[0].need)}` : "";
      redirect(`/admin/pages/${id}?error=${encodeURIComponent(message)}${need}`);
    }
    redirect(`/admin/pages?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/pages");
}

export async function archivePageFormAction(form: FormData) {
  await runPageAction(form, "archive");
}

export async function restorePageFormAction(form: FormData) {
  await runPageAction(form, "restore");
}

export async function restoreVersionFormAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit pages.");
  const id = text(form, "id");
  await redirectUnlessAuthoredPage(person.id, id);
  try {
    await restorePageVersion(id, text(form, "versionId"), person.id);
  } catch (error) {
    if (error instanceof OperationError) redirect(`/admin/pages/${id}?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect(`/admin/pages/${id}`);
}

export async function homepagePageFormAction(form: FormData) {
  await runPageAction(form, "homepage");
}

export async function aliasAdminFormAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit pages.");
  const id = text(form, "aliasId");
  const destinationKind = text(form, "destination");
  const destination = destinationKind === "url"
    ? { kind: "url" as const, url: text(form, "destinationUrl") }
    : destinationKind === "system"
      ? { kind: "system" as const, path: text(form, "systemPath") }
      : { kind: "page" as const, pageId: text(form, "pageId") };
  try {
    await saveManagedAlias({
      id,
      path: text(form, "alias"),
      redirectStatus: text(form, "redirectStatus") === "302" ? 302 : 301,
      skipIfPage: text(form, "skipIfPage") === "1",
      destination,
    });
  } catch (error) {
    if (error instanceof OperationError) {
      const back = id ? `/admin/pages/aliases/${id}` : "/admin/pages/aliases";
      redirect(`${back}?error=${encodeURIComponent(error.message)}`);
    }
    throw error;
  }
  redirect("/admin/pages/aliases");
}

export async function removeAliasAdminFormAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("pages.publish")) throw new Error("You cannot edit pages.");
  await removeAlias(text(form, "aliasId"));
  redirect("/admin/pages/aliases");
}

export async function aliasPageFormAction(form: FormData) {
  await runPageAction(form, "alias");
}

export async function removeAliasPageFormAction(form: FormData) {
  await runPageAction(form, "remove-alias");
}

export async function purgePageFormAction(form: FormData) {
  await runPageAction(form, "purge");
}

export async function clearPageAliasesFormAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("records.purge")) throw new Error("You cannot purge records.");
  const id = text(form, "id");
  await redirectUnlessAuthoredPage(person.id, id);
  await removePageAliases(id);
  try {
    await purgePage(id, person.id);
  } catch (error) {
    if (error instanceof OperationError) {
      const back = text(form, "returnTo");
      const target = back.startsWith("/") && !back.startsWith("//") && !back.includes("?") ? back : `/admin/pages/${id}`;
      redirect(`${target}?error=${encodeURIComponent(error.message)}`);
    }
    throw error;
  }
  redirect("/admin/pages");
}

export async function createCompanyAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("operators.manage")) throw new Error("You cannot create an organization.");
  const name = text(form, "name");
  if (!name) redirect("/admin/organizations?error=Name%20is%20required");
  const id = await createCompany(name, text(form, "timezone") || "America/Boise", person.id);
  if (form.get("paid") === "1") {
    const current = await organizationSending(id);
    await saveOrganizationSending(person.id, { ...current, paid: true });
  }
  redirect("/admin/organizations");
}

export async function saveOrganizationAction(form: FormData) {
  const id = text(form, "id");
  const { person, caps } = await requireStaff();
  if (!caps.has("operators.manage")) throw new Error("You cannot edit an organization.");
  try {
    await updateCompany(id, text(form, "name"), text(form, "timezone") || "America/Boise", person.id);
    const current = await organizationSending(id);
    await saveOrganizationSending(person.id, { ...current, paid: form.get("paid") === "1" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save.";
    redirect(`/admin/organizations/${id}?error=${encodeURIComponent(message)}`);
  }
  redirect(`/admin/organizations/${id}?saved=1`);
}

export async function companyStatusAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("operators.manage")) throw new Error("You cannot archive an organization.");
  const id = text(form, "id");
  if (text(form, "action") === "restore") await restoreCompany(id, person.id);
  else await archiveCompany(id, person.id);
  redirect("/admin/organizations");
}

export async function hideArchivedOrganizationsAction(form: FormData) {
  const { person } = await requireStaff();
  await setSetting(`companies_hide_archived:${person.id}`, form.get("hide") === "1" ? "on" : "off");
  redirect("/admin/organizations");
}

export async function inviteAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("people.manage") && !caps.has("operators.manage")) throw new Error("You cannot invite people.");
  const email = text(form, "email");
  if (!email.includes("@")) redirect(peopleReturn(form, { error: "Email is required" }));
  const rank = await highestRoleRank(person.id);
  const allowed = invitationRoleChoices(rank);
  const requested = text(form, "role");
  const role = allowed.includes(requested as (typeof allowed)[number]) ? requested : defaultInvitationRole(rank);
  const result = await createInvitation(text(form, "companyId"), email, [], person.id, role === "authenticated" ? "" : role);
  const failure = await invitationFailure(email.toLowerCase(), inviteUrl(result.token));
  if (failure) redirect(peopleReturn(form, { error: failure }));
  redirect(peopleReturn(form, { sent: "1" }));
}

async function invitationFailure(to: string, link: string) {
  try {
    const failure = await sendInvitationEmail({ to, link });
    return failure ? `${failure} The invitation is saved. Copy the invite link and send it yourself.` : "";
  } catch (error) {
    const message = error instanceof Error ? error.message : "The invitation email could not be sent.";
    return `${message} The invitation is saved. Copy the invite link and send it yourself.`;
  }
}

async function pendingInviteGate(id: string) {
  const { person, caps } = await requireStaff();
  if (!caps.has("people.manage") && !caps.has("operators.manage")) throw new Error("You cannot invite people.");
  const invite = await invitationRecord(id);
  if (!caps.has("operators.manage") && !caps.has("install.settings")) {
    const companies = await manageableCompanies(person.id);
    if (!companies.some((company) => company.id === invite.companyId)) throw new Error("You cannot invite people.");
  }
  return person;
}

export async function inviteLinkAction(id: string) {
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) throw new Error("That invitation is not pending.");
  await pendingInviteGate(id);
  const invite = await invitationLink(id);
  return invite.url;
}

async function unusedInviteGate(id: string) {
  const { person, caps } = await requireStaff();
  if (!caps.has("people.manage") && !caps.has("operators.manage")) throw new Error("You cannot invite people.");
  const invite = await unusedInvitationRecord(id);
  if (!caps.has("operators.manage") && !caps.has("install.settings")) {
    const companies = await manageableCompanies(person.id);
    if (!companies.some((company) => company.id === invite.companyId)) throw new Error("You cannot invite people.");
  }
  return person;
}

export async function deleteInviteAction(form: FormData) {
  const id = text(form, "id");
  try {
    const person = await unusedInviteGate(id);
    await deletePendingInvitation(id, person.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "That invitation cannot be deleted.";
    redirect(peopleReturn(form, { error: message }));
  }
  redirect(peopleReturn(form));
}

export async function resendInviteAction(form: FormData) {
  const id = text(form, "id");
  try {
    await pendingInviteGate(id);
    const invite = await invitationLink(id);
    const failure = await invitationFailure(invite.email, invite.url);
    if (failure) redirect(peopleReturn(form, { error: failure }));
  } catch (error) {
    if (typeof error === "object" && error && "digest" in error && String((error as { digest: string }).digest).startsWith("NEXT_REDIRECT")) throw error;
    const message = error instanceof Error ? error.message : "That invitation is not pending.";
    redirect(peopleReturn(form, { error: message }));
  }
  redirect(peopleReturn(form, { sent: "1" }));
}

export async function deactivateAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("people.manage") && !caps.has("operators.manage")) throw new Error("You cannot deactivate people.");
  try {
    await deactivatePerson(text(form, "id"), person.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not deactivate";
    redirect(peopleReturn(form, { error: message }));
  }
  redirect(peopleReturn(form));
}

export async function themeAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot change the theme.");
  for (const key of themePackageKeys()) await ensureTheme(key, themeLabel(key), {});
  const requested = text(form, "theme").replace(/[^a-z0-9-]/g, "");
  const themeKey = themeFields(requested).length ? requested : DEFAULT_THEME_KEY;
  await ensureTheme(themeKey, themeLabel(themeKey), {});
  if (text(form, "action") === "activate") {
    try {
      await activateTheme(themeKey);
      await recordAudit({ action: "theme.activate", targetType: "theme", result: "ok", detail: { theme: themeKey } });
    } catch (error) {
      if (typeof error === "object" && error && "digest" in error && String((error as { digest: string }).digest).startsWith("NEXT_REDIRECT")) throw error;
      const message = error instanceof Error ? error.message : "That theme could not be activated.";
      redirect(`/admin/theme?error=${encodeURIComponent(message)}`);
    }
  } else {
    const current = await themeByKey(themeKey);
    const previous = current ? JSON.parse(current.settings_json) as Record<string, string> : {};
    const settings: Record<string, string> = {};
    for (const group of themeFields(themeKey)) {
      for (const field of group.fields) {
        settings[field.id] = field.type === "boolean" ? (form.get(field.id) === "1" ? "true" : "false") : text(form, field.id);
      }
    }
    const brand = brandAsset({ ...previous, ...settings });
    if (settings.logoLight) settings.logoImage = brand.light;
    else if (previous.logoImage) settings.logoImage = previous.logoImage;
    if (brand.favicon) settings.favicon = brand.favicon;
    else if (previous.favicon && !settings.iconOne && !settings.iconTwo) settings.favicon = previous.favicon;
    for (const face of themeFontFiles(themeKey)) {
      const key = fontLoadKey(face.family);
      if (/^font_load__[a-z0-9-]+$/.test(key)) settings[key] = form.get(key) === "1" ? "true" : "false";
    }
    await saveThemeSettings(themeKey, settings);
    await setSetting("cache_generation", String(Date.now()));
    const group = text(form, "returnGroup").replace(/[^a-z0-9-]/g, "");
    const requestedNext = text(form, "nextView").replace(/[^a-z0-9-]/g, "");
    const nextView = themeFields(requestedNext).length ? requestedNext : "";
    const view = nextView || themeKey;
    const params = new URLSearchParams();
    if (view) params.set("view", view);
    if (!nextView && group) params.set("group", group);
    redirect(params.size ? `/admin/theme?${params}` : "/admin/theme");
  }
  redirect("/admin/theme");
}

export async function themeCustomCssAction(form: FormData): Promise<{ error: string } | { ok: true }> {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) return { error: "You cannot change the theme." };
  const raw = form.get("css");
  if (typeof raw !== "string") return { error: "That stylesheet could not be saved." };
  const themeKey = text(form, "theme");
  try {
    writeThemeCustomCss(themeKey, raw);
    await setSetting("cache_generation", String(Date.now()));
    await recordAudit({ actorId: person.id, action: "theme.custom-css", targetType: "theme", targetId: themeKey, result: "ok" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "That theme is not available." || message === "That stylesheet could not be saved." || message === "Custom CSS is limited to 200 KB.") return { error: message };
    return { error: "That stylesheet could not be saved." };
  }
  return { ok: true };
}

export async function cacheAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot change cache.");
  if (form.has("enabled")) await setSetting("public_cache", text(form, "enabled") === "1" ? "on" : "off");
  if (text(form, "action") === "clear") {
    await setSetting("cache_generation", String(Date.now()));
    await recordAudit({ actorId: person.id, action: "cache.clear", targetType: "cache", result: "ok" });
  }
  redirect("/admin/cache");
}

export async function keyAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot manage API keys.");
  await assertExtensionEnabled("management-api");
  const id = text(form, "id");
  try {
    if (text(form, "intent") === "block") await blockApiKeyByKey(id, person.id);
    else if (text(form, "intent") === "revoke") await revokeApiKey(id, person.id);
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "That key could not be changed.";
    redirect(`/admin/keys?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/keys");
}

export async function unblockApiKeyAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot manage API keys.");
  await unblockApiKeyPerson(text(form, "personId"), person.id);
  redirect("/admin/keys");
}

export async function saveApiKeyRolesAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot manage API keys.");
  await saveApiKeyRoles(form.getAll("role").map((value) => String(value)), person.id);
  redirect("/admin/keys");
}

function canEditPages(caps: Set<string>) {
  return caps.has("pages.draft") || caps.has("pages.publish") || caps.has("files.manage");
}

const IMAGE_KINDS = new Set<UploadKind>(["jpeg", "png", "webp", "svg"]);
const FILE_KINDS = new Set<UploadKind>(["jpeg", "png", "webp", "svg", "pdf", "woff2", "mp4", "webm"]);
const VIDEO_KINDS = new Set<UploadKind>(["mp4", "webm"]);
const FONT_KINDS = new Set<UploadKind>(["woff2"]);

async function readUpload(file: File, allowed: Set<UploadKind>): Promise<{ error: string } | { bytes: Buffer; mime: string }> {
  const kind = uploadKind(file);
  if (!kind || !allowed.has(kind)) {
    if (allowed.has("woff2") && allowed.size === 1) return { error: "Use a WOFF2 file." };
    if (allowed.has("mp4") && !allowed.has("pdf")) return { error: "Use an MP4 or WebM video." };
    return { error: allowed.has("mp4") ? "Use JPG, PNG, WebP, SVG, PDF, WOFF2, MP4, or WebM." : "Use JPG, PNG, WebP, or SVG." };
  }
  if (file.size > MAX_UPLOAD_BYTES) return { error: `Files must be ${MAX_UPLOAD_LABEL} or smaller.` };
  let bytes = Buffer.from(await file.arrayBuffer());
  if (!uploadBytesMatch(kind, bytes)) return { error: "That file does not match its type." };
  if (kind === "svg") {
    const clean = sanitizeSvg(bytes.toString("utf8"));
    if (!clean) return { error: "That SVG could not be used. Save it as a plain SVG and try again." };
    bytes = Buffer.from(clean);
  }
  return { bytes, mime: uploadMime(kind) };
}

async function storeUpload(file: File, folderId = "", allowed: Set<UploadKind> = FILE_KINDS): Promise<{ error: string } | { id: string; name: string; folderId: string; bytes: number; weight?: string }> {
  const { person, caps } = await requireStaff();
  if (!caps.has("files.manage")) return { error: "You cannot upload files." };
  await assertExtensionEnabled("files");
  const prepared = await readUpload(file, allowed);
  if ("error" in prepared) return prepared;
  const { saveFile } = await import("@/lib/data/operations");
  const storageKey = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "")}`;
  const directory = filesDirectory();
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(directory, storageKey), prepared.bytes);
  try {
    const id = await saveFile({
      name: file.name,
      mime: prepared.mime,
      bytes: prepared.bytes.length,
      visibility: prepared.mime === "application/pdf" ? "private" : "public",
      storageKey,
      folderId,
    });
    await recordAudit({ actorId: person.id, action: "file.upload", targetType: "file", result: "ok" });
    return { id: String(id), name: file.name, folderId, bytes: prepared.bytes.length, weight: prepared.mime === "font/woff2" ? fontWeightFromBytes(prepared.bytes) : undefined };
  } catch (error) {
    removeStoredFile(storageKey);
    return { error: error instanceof Error ? error.message : "The upload did not finish." };
  }
}

export async function uploadFileAction(form: FormData) {
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) redirect("/admin/files?error=File%20is%20required");
  const saved = await storeUpload(file);
  if ("error" in saved) redirect(`/admin/files?error=${encodeURIComponent(saved.error)}`);
  redirect("/admin/files");
}

export async function uploadImageAction(form: FormData) {
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "File is required." };
  return storeUpload(file, String(form.get("folder") || ""), IMAGE_KINDS);
}

export async function uploadFontAction(form: FormData) {
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "File is required." };
  return storeUpload(file, String(form.get("folder") || ""), FONT_KINDS);
}

export async function uploadVideoAction(form: FormData) {
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "File is required." };
  return storeUpload(file, String(form.get("folder") || ""), VIDEO_KINDS);
}

export async function uploadLibraryAction(form: FormData) {
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "File is required." };
  return storeUpload(file, String(form.get("folder") || ""), FILE_KINDS);
}

export async function createFolderAction(name: string, parentId: string): Promise<{ error: string } | { id: string; name: string; parentId: string }> {
  const { caps } = await requireStaff();
  if (!canEditPages(caps)) return { error: "You cannot organize images." };
  const { createFileFolder, OperationError } = await import("@/lib/data/operations");
  try {
    return await createFileFolder(name, parentId);
  } catch (error) {
    return { error: error instanceof OperationError ? error.message : "The folder was not created." };
  }
}

export async function moveImageAction(fileId: string, folderId: string): Promise<{ error: string } | { ok: true }> {
  const { caps } = await requireStaff();
  if (!canEditPages(caps)) return { error: "You cannot organize images." };
  const { moveLibraryFile, OperationError } = await import("@/lib/data/operations");
  try {
    await moveLibraryFile(fileId, folderId);
    return { ok: true };
  } catch (error) {
    return { error: error instanceof OperationError ? error.message : "The image was not moved." };
  }
}

export async function imageUsageAction(fileId: string): Promise<{ error: string; pages: string[] } | { pages: string[] }> {
  const { caps } = await requireStaff();
  if (!canEditPages(caps)) return { error: "You cannot delete images.", pages: [] as string[] };
  const { imagePages } = await import("@/lib/data/operations");
  return { pages: await imagePages(fileId) };
}

export async function imageDetailsAction(fileId: string): Promise<{ error: string } | { width: number; height: number; bytes: number }> {
  const { caps } = await requireStaff();
  if (!canEditPages(caps)) return { error: "You cannot view images." };
  const { getFile } = await import("@/lib/data/operations");
  const file = await getFile(fileId);
  if (!file) return { error: "That image was not found." };
  let width = 0;
  let height = 0;
  try {
    const sharp = (await import("sharp")).default;
    const meta = await sharp(storedFile(String(file.storage_key))).metadata();
    width = meta.width || 0;
    height = meta.height || 0;
  } catch {
    width = 0;
    height = 0;
  }
  if (!width && String(file.mime) === "image/svg+xml") {
    try {
      const size = svgSize(fs.readFileSync(storedFile(String(file.storage_key)), "utf8"));
      width = size.width;
      height = size.height;
    } catch {
      width = 0;
      height = 0;
    }
  }
  return { width, height, bytes: Number(file.bytes) };
}

export async function replaceImageAction(form: FormData): Promise<{ error: string } | { bytes: number }> {
  const { person, caps } = await requireStaff();
  if (!canEditPages(caps)) return { error: "You cannot replace images." };
  const file = form.get("file");
  const fileId = String(form.get("id") || "");
  if (!(file instanceof File) || !file.size) return { error: "File is required." };
  const { getFile, replaceLibraryFile, OperationError } = await import("@/lib/data/operations");
  const current = await getFile(fileId);
  if (!current) return { error: "That image was not found." };
  const currentMime = String(current.mime);
  const prepared = await readUpload(file, currentMime === "font/woff2" ? FONT_KINDS : currentMime === "application/pdf" ? new Set<UploadKind>(["pdf"]) : IMAGE_KINDS);
  if ("error" in prepared) return prepared;
  const storageKey = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "")}`;
  const directory = filesDirectory();
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(directory, storageKey), prepared.bytes);
  try {
    const previous = await replaceLibraryFile(fileId, { mime: prepared.mime, bytes: prepared.bytes.length, storageKey });
    removeStoredFile(String(previous.storage_key));
    await recordAudit({ actorId: person.id, action: "file.replace", targetType: "file", targetId: fileId, result: "ok" });
    return { bytes: prepared.bytes.length };
  } catch (error) {
    removeStoredFile(storageKey);
    return { error: error instanceof OperationError ? error.message : "The image was not replaced." };
  }
}

export async function deleteImageAction(fileId: string): Promise<{ error: string } | { ok: true }> {
  const { person, caps } = await requireStaff();
  if (!canEditPages(caps)) return { error: "You cannot delete images." };
  const { getFile, removeLibraryFile, themeSettingRows, OperationError } = await import("@/lib/data/operations");
  const current = await getFile(fileId);
  if (!current) return { error: "That image was not found." };
  const { fontUsers } = await import("@/lib/theme-fonts");
  const held = fontUsers(String(current.name), await themeSettingRows());
  if (held.length) return { error: `${held.join(", ")} still uses this font.` };
  try {
    const file = await removeLibraryFile(fileId);
    removeStoredFile(String(file.storage_key));
    await recordAudit({ actorId: person.id, action: "file.delete", targetType: "file", targetId: fileId, result: "ok" });
    return { ok: true };
  } catch (error) {
    return { error: error instanceof OperationError ? error.message : "The image was not deleted." };
  }
}

export async function closeAccessRequestAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("people.manage") && !caps.has("operators.manage")) throw new Error("You cannot close a request.");
  await closeAccessRequest(text(form, "id"), person.id);
  redirect(peopleReturn(form));
}

async function resetGate(id: string) {
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) throw new Error("That person cannot reset a password.");
  const { person, caps } = await requireStaff();
  if (!caps.has("people.manage") && !caps.has("operators.manage")) throw new Error("You cannot reset a password.");
  return person;
}

function resetToken(link: string) {
  try {
    const match = new URL(link, "https://cp.smithworks.marketing").pathname.match(/^\/reset\/([a-f0-9]{48})$/);
    return match?.[1] || "";
  } catch {
    return "";
  }
}

export async function passwordResetLinkAction(id: string) {
  try {
    const person = await resetGate(id);
    const created = await createPasswordReset(id, person.id);
    return { url: resetUrl(created.token) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "That person cannot reset a password." };
  }
}

export async function sendPasswordResetAction(id: string, link: string) {
  try {
    await resetGate(id);
    const token = resetToken(link);
    const account = await openPasswordReset(id, token);
    const url = resetUrl(token);
    const sent = await sendPasswordResetEmail({ to: account.email, name: account.name || "", link: url });
    if (sent) return "";
    const mailed = await sendMail({
      to: account.email,
      subject: "Reset your Smithworks password",
      text: `Set a new password for your account:\n\n${url}\n\nThis link works for one hour. If you did not ask for it, you can ignore this email.`,
    });
    return mailed ? "" : "The password reset email could not be sent. Copy the link and send it yourself.";
  } catch (error) {
    return error instanceof Error ? error.message : "The password reset email could not be sent.";
  }
}

export async function restorePersonAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("people.manage") && !caps.has("operators.manage")) throw new Error("You cannot restore a person.");
  await restorePerson(text(form, "id"), person.id);
  redirect(peopleReturn(form));
}

export async function deletePersonAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("people.manage") && !caps.has("operators.manage")) throw new Error("You cannot delete a person.");
  try {
    await deleteDeactivatedPerson(text(form, "id"), person.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Deactivate the account before it can be deleted.";
    redirect(peopleReturn(form, { error: message }));
  }
  redirect(peopleReturn(form));
}

export async function savePersonAccessAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("presets.assign") && !caps.has("operators.manage")) throw new Error("You cannot change this account.");
  const id = text(form, "id");
  try {
    await savePersonAccess({
      personId: id,
      roleKey: text(form, "role"),
      groupIds: form.getAll("groupId").map((value) => String(value)),
      actorId: person.id,
    });
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not save";
    redirect(`/admin/people/${id}?error=${encodeURIComponent(message)}`);
  }
  redirect(`/admin/people/${id}`);
}

export async function saveGroupRoleAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("presets.assign") && !caps.has("operators.manage")) throw new Error("You cannot change this team.");
  const id = text(form, "id");
  try {
    await saveGroupRole({ groupId: id, name: text(form, "name"), roleKey: text(form, "role"), actorId: person.id });
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not save";
    redirect(`/admin/groups/${id}?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/groups");
}

export async function groupAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("presets.assign") && !caps.has("operators.manage")) throw new Error("You cannot change teams.");
  const action = text(form, "action");
  if (action === "member") {
    await addGroupMember(text(form, "groupId"), text(form, "personId"), person.id);
  } else if (action === "organization") {
    await addGroupOrganization(text(form, "groupId"), text(form, "companyId"), person.id);
  } else if (action === "grant") {
    throw new Error("You cannot change teams.");
  } else if (action === "rename") {
    await renameGroup(text(form, "groupId"), text(form, "name"), person.id);
  } else {
    await createGroup(text(form, "name"), person.id);
  }
  redirect("/admin/groups");
}

export async function deleteFormAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("install.settings")) throw new Error("You cannot edit forms.");
  await assertExtensionEnabled("forms");
  try {
    await deleteForm(text(form, "id"));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not delete";
    redirect(`/admin/forms?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/forms");
}

export async function deleteSubmissionAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("install.settings")) throw new Error("You cannot edit forms.");
  await assertExtensionEnabled("forms");
  try {
    await deleteSubmission(text(form, "id"));
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not delete";
    redirect(`/admin/forms?tab=submissions&error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/forms?tab=submissions");
}

export async function siteInformationAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) throw new Error("You cannot change the site information.");
  try {
    await saveSiteInformation({
      name: text(form, "siteName"),
      description: text(form, "siteDescription"),
      adminId: text(form, "siteAdmin"),
      timezone: text(form, "timezone"),
      imageId: text(form, "defaultFeaturedImage"),
      address1: text(form, "siteAddress1"),
      address2: text(form, "siteAddress2"),
      city: text(form, "siteCity"),
      state: text(form, "siteState"),
      postal: text(form, "sitePostal"),
      country: text(form, "siteCountry"),
      phone: text(form, "sitePhone"),
      email: text(form, "siteEmail"),
    });
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not save";
    redirect(`/admin/settings/site?error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/settings/site");
}

export async function formAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("install.settings")) throw new Error("You cannot edit forms.");
  await assertExtensionEnabled("forms");
  const id = await createForm(text(form, "title"));
  redirect(`/admin/forms/${id}`);
}

export async function updateFormAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("install.settings")) throw new Error("You cannot edit forms.");
  await assertExtensionEnabled("forms");
  const id = text(form, "id");
  let fields: unknown = [];
  try {
    fields = JSON.parse(text(form, "fields") || "[]");
  } catch {
    fields = [];
  }
  try {
    await updateForm({
      id,
      title: text(form, "title"),
      fields,
      successMessage: text(form, "success"),
      thankYou: text(form, "thankYou"),
      page: text(form, "page"),
      parameter: text(form, "parameter"),
      url: text(form, "url"),
      notifyEmail: text(form, "notify"),
      confirmVisitor: form.get("confirm") === "1",
      stackMd: form.get("stackMd") !== "0",
      ...(form.has("visitorEmail") ? { visitorEmailId: text(form, "visitorEmail"), teamEmailId: text(form, "teamEmail") } : {}),
      ...(form.has("contactOrganization") ? { contactOrganizationId: text(form, "contactOrganization"), contactOwnerId: text(form, "contactOwner"), contactTeamId: text(form, "contactTeam") } : {}),
    });
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not save";
    redirect(`/admin/forms/${id}?error=${encodeURIComponent(message)}`);
  }
  redirect(formPropertiesReturn(text(form, "next"), id) || `/admin/forms/${id}`);
}

export async function propertyAction(form: FormData) {
  const { caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("install.settings")) throw new Error("You cannot edit properties.");
  await assertExtensionEnabled("forms");
  const action = text(form, "action");
  const formId = text(form, "form");
  const back = /^[0-9a-f-]{36}$/i.test(formId) ? `?form=${formId}` : "";
  try {
    const options = (() => {
      try {
        const parsed = JSON.parse(text(form, "options") || "[]") as unknown;
        return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
      } catch {
        return [];
      }
    })();
    const key = text(form, "key");
    const property = { label: text(form, "label"), type: text(form, "type") || "text", options };
    if (action === "update") await updateProperty(key, property);
    else if (action === "delete") await deleteProperty(key);
    else if (action === "archive") await archiveProperty(key);
    else if (action === "restore") await restoreProperty(key);
    else await createProperty(property);
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "Could not save";
    redirect(`/admin/properties${back}${back ? "&" : "?"}error=${encodeURIComponent(message)}`);
  }
  redirect(`/admin/properties${back}`);
}

export async function retryNotificationAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.draft") && !caps.has("install.settings")) throw new Error("You cannot retry a notification.");
  await assertExtensionEnabled("notifications");
  try {
    const { retryFailedFormEmails } = await import("@/lib/data/email-delivery");
    await retryFailedFormEmails(text(form, "id"));
    await recordAudit({ actorId: person.id, action: "notification.retry", targetType: "submission", targetId: text(form, "id"), result: "ok" });
  } catch (error) {
    const message = error instanceof OperationError ? error.message : "That email could not be sent.";
    redirect(`/admin/forms?tab=submissions&error=${encodeURIComponent(message)}`);
  }
  redirect("/admin/forms?tab=submissions");
}

export async function tableAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.draft")) throw new Error("You cannot edit data tables.");
  await assertExtensionEnabled("data-tables");
  const allowed = await scopeCompanyIds(person.id);
  const companyId = text(form, "companyId");
  if (!allowed.includes(companyId)) redirect("/admin/tables?error=Choose%20an%20organization");
  if (text(form, "action") === "row") {
    await addDataRow(text(form, "tableId"), companyId, { value: text(form, "value") });
  } else {
    await createDataTable(companyId, text(form, "name"), ["value"]);
  }
  redirect("/admin/tables");
}

export async function rollbackAction(form: FormData) {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.publish")) throw new Error("You cannot roll back a page.");
  await rollbackPage(text(form, "id"), person.id);
  redirect(`/admin/pages/${text(form, "id")}`);
}
