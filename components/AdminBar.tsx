import Link from "next/link";
import { AdminBarShell } from "@/components/AdminBarShell";
import { AdminMenu } from "@/components/AdminMenu";
import { DashboardTabs } from "@/components/DashboardTabs";
import { PageTabs } from "@/components/PageTabs";
import { SearchTabs } from "@/components/SearchTabs";
import { listDashboardTitles } from "@/lib/data/dashboards";
import { listPanels } from "@/lib/data/panels";
import { listRecentEmails } from "@/lib/data/emails";
import { SECTIONS, visibleDestinations } from "@/lib/destinations";
import { enabledExtensionIds, extensionMenuAccess } from "@/lib/extension-state";
import { getSetting, listRecentPages } from "@/lib/data/operations";
import { returnFromMasqueradeAction } from "@/app/admin/masquerade/actions";
import { currentPerson, currentSession, personCapabilities } from "@/lib/session";
import { helpAction } from "@/app/shell-actions";
import { OpenHelpButton } from "@/components/OpenHelpButton";
import { canOpenHelp } from "@/lib/extension-access";
import { showHelpMenu } from "@/lib/help-menu";
import { signedInHomePath } from "@/lib/role-home";

export async function AdminBar() {
  const person = await currentPerson();
  if (!person) return null;
  const session = await currentSession();
  const visiting = Boolean(session?.actorId);
  const { caps } = await personCapabilities(person.id);
  const menuAccess = await extensionMenuAccess(person.id);
  const items = visibleDestinations(caps, await enabledExtensionIds(), menuAccess);
  const showGetHelp = canOpenHelp(menuAccess.rank, menuAccess.roles);
  const showHelp = showHelpMenu({ documentation: caps.has("documentation.read"), tips: true, help: showGetHelp });
  const canEdit = caps.has("pages.draft") || caps.has("pages.publish");
  const [pages, emails] = canEdit ? await Promise.all([listRecentPages(), listRecentEmails()]) : [[], []];
  const emailTabs = items.some((item) => item.href === "/admin/emails");
  const showBoards = items.some((item) => item.href === "/admin/dashboards" || item.href === "/admin/panels");
  const [dashboards, panels] = showBoards ? await Promise.all([listDashboardTitles(), listPanels()]) : [[], []];
  const helpOn = (await getSetting(`help:${person.id}`)) !== "off";
  const homeHref = await signedInHomePath(person.id);
  return (
    <AdminBarShell>
      <Link href={homeHref || "/"} aria-label="Home">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M12 3.2 3 11h2v9h5v-6h4v6h5v-9h2L12 3.2z" />
        </svg>
      </Link>
      {items.length ? (
      <>
      <button type="button" className="bar-toggle" aria-label="Admin menu" aria-expanded="false" aria-controls="admin-menu">
        <svg className="icon-open" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z" />
        </svg>
        <svg className="icon-close" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M6.2 4.8 12 10.6l5.8-5.8 1.4 1.4L13.4 12l5.8 5.8-1.4 1.4L12 13.4l-5.8 5.8-1.4-1.4L10.6 12 4.8 6.2z" />
        </svg>
      </button>
      <div className="bar-main" id="admin-menu">
      <nav className="groups" aria-label="Admin">
        <AdminMenu href="/admin" label="Admin">
          <ul>
            {SECTIONS.map((group) => {
              const links = items.filter((item) => item.group === group.group);
              if (!links.length) return null;
              return (
                <li key={group.href} className="menu-branch">
                  <Link href={group.href}>{group.label}</Link>
                  <ul>
                    {links.map((item) => {
                      if (item.href === "/admin/pages") {
                        return (
                          <li key={item.href} className="menu-branch">
                            <Link href={item.href}>Pages</Link>
                            <ul>
                              <li><Link href="/admin/pages/new">New Page</Link></li>
                              {pages.map((page) => <li key={page.id}><Link href={`/admin/pages/${page.id}`} title={page.title}>{page.title}</Link></li>)}
                              <li><Link href="/admin/pages">View all</Link></li>
                            </ul>
                          </li>
                        );
                      }
                      if (item.href === "/admin/emails") {
                        return (
                          <li key={item.href} className="menu-branch">
                            <Link href={item.href}>Emails</Link>
                            <ul>
                              <li><Link href="/admin/emails#new">New Email</Link></li>
                              {emails.map((email) => <li key={email.id}><Link href={`/admin/emails/${email.id}`} title={email.title}>{email.title}</Link></li>)}
                              <li><Link href="/admin/emails">View all</Link></li>
                            </ul>
                          </li>
                        );
                      }
                      if (item.href === "/admin/templates") {
                        return (
                          <li key={item.href} className="menu-branch">
                            <Link href={item.href}>Templates</Link>
                            <ul>
                              <li><Link href="/admin/templates">Page templates</Link></li>
                              {emailTabs ? <li><Link href="/admin/templates/email">Email templates</Link></li> : null}
                            </ul>
                          </li>
                        );
                      }
                      if (item.href === "/admin/modules") {
                        return (
                          <li key={item.href} className="menu-branch">
                            <Link href={item.href}>Modules</Link>
                            <ul>
                              <li><Link href="/admin/modules">Page modules</Link></li>
                              {emailTabs ? <li><Link href="/admin/modules/email">Email modules</Link></li> : null}
                            </ul>
                          </li>
                        );
                      }
                      if (item.href === "/admin/dashboards") {
                        return (
                          <li key={item.href} className="menu-branch">
                            <Link href={item.href}>Dashboards</Link>
                            <ul>
                              {dashboards.map((dashboard) => <li key={dashboard.id}><Link href={`/admin/dashboards/${dashboard.id}`}>{dashboard.title}</Link></li>)}
                            </ul>
                          </li>
                        );
                      }
                      if (item.href === "/admin/panels") {
                        return (
                          <li key={item.href} className="menu-branch">
                            <Link href={item.href}>Panels</Link>
                            <ul>
                              {panels.map((panel) => <li key={panel.id}><Link href={`/admin/panels/${panel.id}`}>{panel.title}</Link></li>)}
                            </ul>
                          </li>
                        );
                      }
                      return <li key={item.href}><Link href={item.href}>{item.label}</Link></li>;
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </AdminMenu>
      </nav>
      </div>
      </>
      ) : null}
      <PageTabs />
      <SearchTabs />
      <DashboardTabs />
      <div className="bar-tools">
      {visiting ? (
        <div className="masquerade-as">
          <span>Logged in as {person.name || person.email}</span>
          <form action={returnFromMasqueradeAction}>
            <button type="submit" aria-label="Switch back to your account">
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d="M7 7h11v2H7V7zm0 4h11v2H7v-2zm0 4h7v2H7v-2zM4.5 6.2 1 9.7l3.5 3.5 1.4-1.4L3.8 9.7l2.1-2.1L4.5 6.2z" />
              </svg>
            </button>
          </form>
        </div>
      ) : null}
      {showHelp ? (
      <AdminMenu className="bar-help" holdOnNarrow href="/admin/help" ariaLabel="Help" label={
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M11.07 12.85c.77-1.39 2.25-2.21 3.11-3.44.91-1.29.4-3.7-2.18-3.7-1.69 0-2.52 1.28-2.87 2.34L6.54 6.96C7.25 4.83 9.18 3 11.99 3c2.35 0 3.96 1.07 4.78 2.41.7 1.15 1.11 3.3.03 4.9-1.2 1.77-2.35 2.31-2.97 3.45-.25.46-.35.76-.35 2.24h-2.42c-.01-.9-.01-1.73.01-2.15zM14 20c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2z" />
        </svg>
      }>
        <ul>
          <li><Link href="/admin/docs">Documentation</Link></li>
          <li>
            <form action={helpAction}><button type="submit">{helpOn ? "Hide tool tips" : "Show tool tips"}</button></form>
          </li>
          <li><OpenHelpButton>Get help</OpenHelpButton></li>
        </ul>
      </AdminMenu>
      ) : null}
      <AdminMenu className="user-menu" holdOnNarrow href="/account" ariaLabel={`Account for ${person.name}`} label={
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="currentColor" d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5z" />
        </svg>
      }>
        <ul>
          <li><Link href="/account">Account</Link></li>
          <li>
            <form method="post" action="/sign-out"><button type="submit">Sign out</button></form>
          </li>
        </ul>
      </AdminMenu>
      </div>
    </AdminBarShell>
  );
}
