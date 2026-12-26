import { CatalogTabs } from "@/components/CatalogTabs";
import { HeadingHelp } from "@/components/HeadingHelp";
import { ensureEmailLibrary, listEmailModuleDefaults } from "@/lib/data/emails";
import { EMAIL_CLIENT_STYLE, EMAIL_MODULES, EMAIL_MODULE_LABELS, renderEmailFragment } from "@/lib/email-document";
import { requireStaff } from "@/lib/session";

export default async function EmailModulesPage() {
  await requireStaff();
  await ensureEmailLibrary();
  const defaults = await listEmailModuleDefaults();
  return (
    <main>
      <HeadingHelp title="Modules" text="Email modules are the site default for a new module on an email template. Changing one leaves templates and emails as they are until someone resets the template." />
      <CatalogTabs kind="modules" current="email" email />
      <div className="module-cards">
        {EMAIL_MODULES.map((module) => {
          const name = EMAIL_MODULE_LABELS[module];
          const body = renderEmailFragment([{ id: module, module, settings: defaults[module] }], { siteName: "Smithworks" }, true);
          const preview = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1">${EMAIL_CLIENT_STYLE}</head><body style="margin:0;padding:16px;font-family:Arial,sans-serif;background:#fff;">${body}</body></html>`;
          return (
            <a key={module} className="module-card" href={`/admin/modules/email/${module}`} aria-label={`Edit ${name}`}>
              <span className="module-card-name">{name}</span>
              <span className="module-card-stage">
                <iframe title="" srcDoc={preview} scrolling="no" tabIndex={-1} />
              </span>
            </a>
          );
        })}
      </div>
    </main>
  );
}
