import { notFound } from "next/navigation";
import { FormStudio } from "@/components/FormStudio";
import { ensureEmailLibrary, listEmails } from "@/lib/data/emails";
import { enabledExtensionIds } from "@/lib/extension-state";
import { loadResendConfig } from "@/lib/data/resend";
import { formMessageHtml } from "@/lib/html";
import { resendReady } from "@/lib/resend";
import { siteContactReady } from "@/lib/site-info";
import { loadSiteContact } from "@/lib/site-tokens";
import { contactChoices } from "@/lib/data/crm";
import { activeTheme, getForm, listFontFiles, listInstallPages, listProperties } from "@/lib/data/operations";
import { pageAddress, readFormFields, readThankYou } from "@/lib/form-fields";
import { requireStaff } from "@/lib/session";
import { studioAssets } from "@/lib/studio-assets";
import { publicBootstrapCss, themePublicCss } from "@/lib/theme-css";
import { DEFAULT_THEME_KEY } from "@/lib/theme-fields";
import { themeFontPresentation } from "@/lib/theme-fonts";
import type { CSSProperties } from "react";

export default async function FormEditorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const form = await getForm(id);
  if (!form) notFound();
  const theme = await activeTheme();
  const stored = theme ? JSON.parse(theme.settings_json) as Record<string, string> : {};
  const themeKey = theme?.theme_key || DEFAULT_THEME_KEY;
  const fonts = themeFontPresentation(themeKey, stored, await listFontFiles());
  const pages = (await listInstallPages({ all: true })).map((page) => ({ path: pageAddress(page), title: String(page.title || "Page"), status: String(page.status || "") }));
  const properties = (await listProperties()).map((item) => ({ id: item.property_key, label: item.label, type: item.field_type, options: item.options, archived: item.archived }));
  let fields: unknown = [];
  try {
    fields = JSON.parse(form.fields_json);
  } catch {
    fields = [];
  }
  const read = readFormFields(fields);
  const thankYou = readThankYou(String(form.redirect_path || ""));
  await ensureEmailLibrary();
  const [{ caps }, assets, emails, enabled, resend, choices] = await Promise.all([requireStaff(), studioAssets(), listEmails(), enabledExtensionIds(), loadResendConfig(), contactChoices()]);
  return (
    <main className="editor-page">
      <FormStudio
        formId={form.id}
        error={error}
        initial={{
          title: form.title,
          success: formMessageHtml(form.success_message || ""),
          thankYou: thankYou.thankYou,
          page: thankYou.page,
          parameter: thankYou.parameter,
          url: thankYou.url,
          notify: form.notify_email || "",
          confirm: Number(form.confirm_visitor) === 1,
          visitorEmail: form.visitor_email_id || "",
          teamEmail: form.team_email_id || "",
          organizationId: form.contact_organization_id || "",
          ownerId: form.contact_owner_id || "",
          teamId: form.contact_team_id || "",
          sections: read.sections,
        }}
        pages={pages}
        properties={properties}
        emails={emails.map((item) => ({ id: item.id, title: item.title, type: item.type_key }))}
        mailOn={enabled.has("notifications")}
        mailReady={resendReady(resend)}
        contactReady={siteContactReady(await loadSiteContact())}
        bootstrapCss={publicBootstrapCss()}
        themeCss={themePublicCss(themeKey)}
        fontCss={fonts.fontCss}
        vars={fonts.style as CSSProperties}
        files={assets.libraryFiles}
        folders={assets.libraryFolders}
        canDelete={caps.has("files.manage") || caps.has("pages.draft") || caps.has("pages.publish")}
        choices={choices}
        swatches={assets.swatches}
        defaultFontSize={assets.defaultFontSize}
      />
    </main>
  );
}
