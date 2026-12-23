import Link from "next/link";
import { notFound } from "next/navigation";
import { OrganizationSendingList } from "@/app/admin/resend/organizations";
import { ResendSetup } from "@/app/admin/resend/setup";
import { ExtensionAccessForm } from "@/components/ExtensionAccessForm";
import { ExtensionAiSetup } from "@/components/ExtensionAiSetup";
import { HelpButtonForm } from "@/components/HelpButtonForm";
import { ExtensionPower } from "@/components/ExtensionPower";
import { ExtensionTabs } from "@/components/ExtensionTabs";
import { HeadingHelp } from "@/components/HeadingHelp";
import { loadResendConfig } from "@/lib/data/resend";
import { extensionAccessRows, helpGrantedRoles } from "@/lib/extension-access";
import { heldExtensionIds } from "@/lib/development-settings";
import { assertExtensionSet, currentEnabledExtensionIds, installedExtensionIds, loadStoredExtensionAccess } from "@/lib/extension-state";
import { getSetting } from "@/lib/data/operations";
import { getSecretSetting } from "@/lib/secret-settings";
import { blockingDependents, extensionById } from "@/lib/extensions";
import { resendConnected, resendDnsStanding, resendGrantLabel, resendKeyHint, resendReady, resendSetupMethod, resendTestReady, resendTestStanding } from "@/lib/resend";
import { requireStaff } from "@/lib/session";
import { AiKeys } from "@/components/AiKeys";
import { readAiKeys } from "@/lib/ai";
import { SearchSettingsForm } from "@/components/SearchSettingsForm";
import { FiveStarSettingsForm } from "@/components/FiveStarSettingsForm";
import { fiveStarThemeColors, readFiveStarSettings } from "@/lib/five-star";
import { listContentKinds } from "@/lib/data/content-kinds";
import { readSearchSettings } from "@/lib/search-panel";
import { siteContactReady } from "@/lib/site-info";
import { loadSiteContact } from "@/lib/site-tokens";

export default async function ExtensionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; method?: string; focus?: string; tab?: string; saved?: string; removed?: string }> }) {
  const { id } = await params;
  const { error, method, focus, tab, saved, removed } = await searchParams;
  const { person, caps } = await requireStaff();
  const extension = extensionById(id);
  if (!extension) notFound();
  const installed = await installedExtensionIds();
  if (!extension.required && !installed.has(extension.id)) notFound();
  const enabled = await currentEnabledExtensionIds();
  const on = enabled.has(extension.id);
  const held = heldExtensionIds().has(extension.id);
  const blockedBy = blockingDependents(extension.id, enabled);
  const dependsOn = extension.dependsOn.map((item) => extensionById(item)?.name || item);
  const resendOn = enabled.has("resend");
  const heldByResend = extension.id === "notifications" && resendOn;
  const canDisable = on && !extension.required && blockedBy.length === 0 && !heldByResend;
  const canEnable = !on && !(extension.id === "notifications" && !resendOn);
  const canInstall = caps.has("install.settings");
  const stored = await loadStoredExtensionAccess();
  const rows = extensionAccessRows(stored, extension.id);
  let canEditAccess = false;
  try {
    await assertExtensionSet(person.id, extension.id, "permissions");
    canEditAccess = true;
  } catch {
    canEditAccess = false;
  }
  let canConfigure = false;
  try {
    await assertExtensionSet(person.id, extension.id, "configure");
    canConfigure = true;
  } catch {
    canConfigure = false;
  }
  const status = extension.required ? "On. This extension is required, so it stays on." : blockedBy.length ? `On. ${blockedBy.map((item) => item.name).join(", ")} depends on it, so it stays on.` : on ? "On." : "Off.";
  const resendConfig = extension.id === "notifications" || extension.id === "resend" ? await loadResendConfig() : null;
  const resendIsReady = resendConfig ? resendReady(resendConfig) : false;
  const contactReady = extension.id === "notifications" ? siteContactReady(await loadSiteContact()) : false;
  const access = <ExtensionAccessForm id={extension.id} rows={rows} canEdit={canEditAccess} helpRoles={extension.id === "get-help" ? helpGrantedRoles(stored) : []} />;
  const controls = canInstall && canDisable
    ? <ExtensionPower id={extension.id} name={extension.name} mode="disable" />
    : canInstall && canEnable
      ? <ExtensionPower id={extension.id} name={extension.name} mode="enable" />
      : null;
  const searchSettings = extension.id === "search" ? await readSearchSettings("stored") : null;
  const fiveStarSettings = extension.id === "five-star" ? await readFiveStarSettings() : null;
  const fiveStarTheme = extension.id === "five-star" ? await fiveStarThemeColors() : null;
  const searchKinds = extension.id === "search" ? (await listContentKinds()).map((kind) => ({ key: kind.kind_key, title: kind.title })) : [];
  const configure = (
    <>
      {saved && (extension.id === "search" || extension.id === "five-star") ? <p>Saved.</p> : null}
      {extension.id === "notifications" ? (
        <>
          <p>Notifications sends the emails under Content, then Emails. Turning Resend on turns Notifications on. Turning Resend off turns Notifications off.</p>
          {resendOn && resendIsReady && contactReady ? <p>Resend is ready to send. <Link href="/admin/emails">Open Emails</Link></p> : null}
          {resendOn && !resendIsReady ? <p>Resend is on and is not ready to send. Open <Link href="/admin/extensions/resend">Resend</Link> and finish the sign-in, the from address, and a verified domain.</p> : null}
          {resendOn && resendIsReady && !contactReady ? <p>Add the address, phone, and email on <Link href="/admin/settings/site">Site information</Link> before an email can send.</p> : null}
          {!resendOn ? <p>Turn <Link href="/admin/extensions/resend">Resend</Link> on. Notifications turns on with it.</p> : null}
        </>
      ) : extension.id === "get-help" ? (
        <>
          <p>{extension.summary}</p>
          <p>A note goes to Smithworks. It is not saved as a form on this site.</p>
          {canInstall ? <HelpButtonForm place={(await getSetting("get_help_button")) || ""} /> : null}
        </>
      ) : extension.id === "search" ? (
        <>
          <p>{extension.summary}</p>
          <p>Turning Search off removes the module from page drafts, published pages, and templates, and removes Search links from menus and buttons. Turning Search back on does not put them back.</p>
          {searchSettings && canConfigure ? <SearchSettingsForm config={searchSettings.config} sections={searchSettings.sections} kinds={searchKinds} /> : <p>You cannot change Search.</p>}
          {searchSettings?.waiting.length ? <p>{searchSettings.waiting.join(" and ")} {searchSettings.waiting.length === 1 ? "is" : "are"} off, so that section is hidden. Turning it back on returns the section in its saved place.</p> : null}
        </>
      ) : extension.id === "five-star" ? (
        <>
          <p>{extension.summary}</p>
          <p>Turning 5 Star off hides the rating. Saved ratings stay, and turning it back on returns them.</p>
          {fiveStarSettings && fiveStarTheme && canConfigure ? <FiveStarSettingsForm comments={fiveStarSettings.comments} ratedColor={fiveStarSettings.ratedColor} emptyColor={fiveStarSettings.emptyColor} ratedDefault={fiveStarTheme.ratedColor} emptyDefault={fiveStarTheme.emptyColor} /> : <p>You cannot change 5 Star.</p>}
        </>
      ) : <p>{extension.summary}</p>}
      {extension.id === "notifications" ? null : <p>{status}</p>}
      {dependsOn.length ? <p>Depends on {dependsOn.join(", ")}.</p> : null}
      {controls}
      {on && extension.configureHref && canConfigure && !extension.aiEnablement ? <p><Link href={extension.configureHref}>Open {extension.name}</Link></p> : null}
      {on && canConfigure && extension.aiEnablement ? (
        <>
          {saved === "training" ? <p>Training saved.</p> : null}
          {saved === "restored" ? <p>The starting training is back.</p> : null}
          {error && error !== "key" && error !== "provider" ? <p className="error">{error}</p> : null}
          <ExtensionAiSetup id={extension.id} />
        </>
      ) : null}
      {on && !canConfigure && extension.aiEnablement ? <p>You cannot change {extension.name}.</p> : null}
      {extension.id === "ai" ? (
        <>
          {saved ? <p>Saved.</p> : null}
          {removed ? <p>Removed.</p> : null}
          {error === "key" ? <p className="error">Enter a key.</p> : null}
          {error === "provider" ? <p className="error">That provider is not on this screen.</p> : null}
          {on && canConfigure ? <AiKeys keys={readAiKeys(await getSecretSetting("ai_keys"))} /> : <p>{on ? "You cannot change AI." : "Turn AI on to save a key."}</p>}
        </>
      ) : null}
    </>
  );
  const focusId = focus === "address" || focus === "dns" || focus === "test" || focus === "key" ? focus : "";
  const resendTab = tab === "organizations" || tab === "access" ? tab : resendConfig ? resendSetupMethod(resendConfig, method || "") : "connect";
  return (
    <main>
      <p><Link href="/admin/extensions">Extensions</Link></p>
      <HeadingHelp
        title={extension.name}
        text={extension.id === "resend"
          ? "Resend sends email for this site. Resend Connect signs in on Resend. API Connect uses a pasted key. Access chooses who can open this screen. It starts as Admin. Staff can always open it."
          : extension.id === "ai"
            ? "Configure holds the provider keys. A saved key is not shown again. Access chooses who can change the roles and who can save a key. Staff can always do both."
            : "Configure holds the status for this extension. Access chooses who can change the roles and who can open the settings. Staff can always do both. A role has to be selected."}
      />
      {error && !(extension.id === "ai" && (error === "key" || error === "provider")) ? <p className="error">{error}</p> : null}
      {held ? <p>This is the current version. This site is using the development version instead. <Link href={`/admin/development/extensions/${extension.id}`}>Edit the development version</Link>. Publishing that item makes the development settings the current version.</p> : null}
      {extension.id === "resend" && resendConfig ? (
        <>
          <p>{on ? "Disabling Resend also turns Notifications off." : "Enabling Resend also turns Notifications on."}</p>
          {controls}
          <ResendSetup
            tab={resendTab}
            focus={focusId}
            domain={resendConfig.domain}
            fromName={resendConfig.fromName}
            fromEmail={resendConfig.fromEmail}
            domainId={resendConfig.domainId}
            records={resendConfig.records}
            checkNote={resendConfig.checkNote}
            dnsStanding={resendDnsStanding(resendConfig)}
            testStanding={resendTestStanding(resendConfig)}
            testError={resendConfig.testError}
            connected={resendConnected(resendConfig)}
            grant={resendGrantLabel(resendConfig.grantedScope)}
            keyHint={resendKeyHint(resendConfig.apiKey)}
            hasKey={Boolean(resendConfig.apiKey)}
            testReadyConnect={resendTestReady(resendConfig, "connect")}
            testReadyApi={resendTestReady(resendConfig, "api")}
            blocked={canConfigure ? (on ? "" : "Turn Resend on to connect.") : "You cannot change Resend."}
            access={access}
            organizations={canConfigure ? <OrganizationSendingList /> : <p>You cannot change Resend.</p>}
          />
        </>
      ) : (
        <ExtensionTabs key={tab === "access" ? "access" : "configure"} initial={tab} configure={configure} access={access} />
      )}
    </main>
  );
}
