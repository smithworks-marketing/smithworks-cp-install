import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { FieldHelp } from "@/components/FieldHelp";
import { HeadingHelp } from "@/components/HeadingHelp";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { CoreBuildWatch } from "@/components/CoreBuildWatch";
import { removeHostLoginAction, rollBackCoreAction, saveHostLoginAction, startCoreUpdateAction, startWaitingCoreAction } from "@/app/admin/core-update/actions";
import { coreBuildInstallsOffered, coreBuildSentences, previousPublishedCore } from "@/lib/core-update";
import { hostLoginReady, readWaiting, siteDomain } from "@/lib/core-host";
import { CORE_PACKAGE_FOLDER, corePackageDownloadUrl, corePackageName, ensureCorePackageFolder, integratedCoreReady, uploadedCorePackage } from "@/lib/core-package";
import { loadReleaseCatalog } from "@/lib/status-files";
import { loadStatus } from "@/lib/status-store";
import { coreInstallerReady } from "@/lib/status";
import { requireStaff } from "@/lib/session";
import { redirect } from "next/navigation";

function buildState() {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), "var", "core-update-state.json"), "utf8")) as { state?: string; message?: string; version?: string; startedAt?: string; updatedAt?: string };
  } catch {
    return null;
  }
}

function marked(text: string) {
  return <p className="ai-test-status" role="status">{text}</p>;
}

function savedMessage(text: string) {
  return <p className="ai-test-status is-ready" role="status">{text}</p>;
}

export default async function CoreUpdatePage({ searchParams }: { searchParams: Promise<{ error?: string; reason?: string; queued?: string; saved?: string }> }) {
  const { caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  const { error = "", reason = "", queued = "", saved = "" } = await searchParams;
  const status = await loadStatus();
  const core = status.rows.find((row) => row.kind === "core");
  const ready = core ? coreInstallerReady(core.installed, core.available) : false;
  const update = core?.candidates[0];
  let state = buildState();
  if (state?.state !== "building") await startWaitingCoreAction();
  state = buildState();
  const buildingNow = state?.state === "building";
  const installingOffered = coreBuildInstallsOffered(state?.version, update?.version);
  const waiting = readWaiting();
  const catalog = core ? await loadReleaseCatalog("published") : null;
  const published = catalog?.releases.filter((release) => release.build && release.items.some((item) => item.kind === "core" && item.id === "core")).map((release) => release.version) || [];
  const previous = buildingNow || !core ? "" : previousPublishedCore(core.installed, published);
  const lines = coreBuildSentences(state || {});
  const selfManaged = hostLoginReady();
  const integrated = integratedCoreReady();
  const domain = siteDomain();
  const folder = ensureCorePackageFolder();
  const uploaded = update ? uploadedCorePackage(update.version) : { ok: false as const, reason: "" };
  const packageReady = uploaded.ok;
  return (
    <main>
      <HeadingHelp title="Core installer" text="Hostinger can build the published core on this site. Another host downloads that package, and Update now appears after the package is in the named folder. A build usually takes about 2 minutes. Modules and extensions stay on Status." />
      {error === "ready" ? marked("Core was not updated. No core update is waiting.") : null}
      {error === "updater" ? marked("Core was not updated. The updater is not installed on this server.") : null}
      {error === "backup" ? marked("Core was not updated. The backup could not be saved, so this site is still on the installed version.") : null}
      {error === "rollback" ? marked("The previous core was not restored. This site is still on the installed version.") : null}
      {error === "login" ? marked(reason || "The host login was not saved.") : null}
      {error === "package" ? marked(reason || "Core was not updated. The uploaded package is not ready.") : null}
      {state?.state === "failed" && state.message ? marked(state.message) : null}
      {state?.state === "ready" && state.message ? <p>{state.message}</p> : null}
      {saved === "login" ? savedMessage("The host login is saved beside this site. The token is not shown again.") : null}
      {saved === "removed" ? savedMessage("The host login was removed. This site asks the coordinator to build the published core.") : null}
      {core ? <p>Installed {core.installed}.{ready ? ` Available ${core.available}.` : " No core update is waiting."}</p> : <p>Core is not installed.</p>}
      <CoreBuildWatch active={buildingNow} initial={state || undefined} />
      {buildingNow || state?.state === "failed" ? null : lines.map((line) => <p key={line}>{line}</p>)}
      {buildingNow && waiting ? <p>A core build is already running. Core {waiting.version} will start when it finishes. You can leave this page. Come back to Core installer to see whether it finished.</p> : null}
      {buildingNow && !waiting && ready && update && !installingOffered ? (
        <section className="panel">
          <p>A core build is already running. Try again later, or add this update to the queue. You can leave this page and come back later.</p>
          <form action={startCoreUpdateAction}>
            <p className="actions"><button type="submit">Update after this build</button></p>
          </form>
        </section>
      ) : null}
      {buildingNow && !waiting && previous ? (
        <section className="panel">
          <p>A core build is already running. Try again later, or add the rollback to the queue.</p>
          <form action={rollBackCoreAction}>
            <input type="hidden" name="id" value={previous} />
            <p className="actions"><button type="submit">Roll back after this build</button></p>
          </form>
        </section>
      ) : null}
      {queued === "1" && waiting ? <p>Core {waiting.version} is in the queue. You can leave this page. Come back to Core installer to see whether it finished.</p> : null}
      {previous && !buildingNow ? (
        <details className="core-rollback">
          <summary>Roll back</summary>
          <section className="panel">
            <p>Roll back builds published core {previous} on this site and restarts it. The documentation is the documentation in that published core. The database stays as it is. This usually takes about 2 minutes.</p>
            <p className="actions">
              <ConfirmSubmit action={rollBackCoreAction} id={previous} label={`Roll back to ${previous}`} question={`Roll back to Core ${previous}? This builds that published core on this site. The database stays as it is.`} />
            </p>
          </section>
        </details>
      ) : null}
      {ready && update && !buildingNow && integrated ? (
        <section className="panel">
          <h2>{update.version}</h2>
          <p>{update.summary}</p>
          <p>Update core saves a backup of the build that is running, then builds published core {update.version} on this site and restarts it. Restore on Status restarts the site on that build. This usually takes about 2 minutes. This site stays available until the host switches to that build. The installed version changes when the new build is serving. A failed build leaves this site as it is.</p>
          <form action={startCoreUpdateAction}>
            <p className="actions"><button type="submit">Update core</button></p>
          </form>
          {update.risks.length ? <ul>{update.risks.map((line) => <li key={line}>{line}</li>)}</ul> : null}
        </section>
      ) : null}
      {ready && update && !buildingNow ? (
        <section className="panel">
          <h2>Download package</h2>
          <p>Hostinger is the recommended host for integrated updates. Another host can still apply this core. Download published core {update.version}, then upload {corePackageName(update.version)} to {CORE_PACKAGE_FOLDER} beside this site, outside the application.</p>
          <p><a href={corePackageDownloadUrl(update.version)}>Download core {update.version}</a></p>
          <p>Upload folder: {folder}</p>
          {packageReady ? <p>The uploaded package is {corePackageName(update.version)}. Update now can apply it.</p> : marked(uploaded.reason)}
          {packageReady ? (
            <form action={startCoreUpdateAction}>
              <p className="actions"><button type="submit">Update now</button></p>
            </form>
          ) : null}
        </section>
      ) : null}
      <section className="panel">
        <h2>Host login</h2>
        <p>{selfManaged ? "This site builds its own published core. The host login stays beside the site, outside the application." : "Until a host login is saved, this site asks the coordinator to build the published core. Save a Hostinger API token here so later updates do not need that coordinator."}</p>
        <form id="host-login-form" action={saveHostLoginAction}>
          <p className="label-row"><label htmlFor="username">Hostinger hosting username</label><FieldHelp label="Hostinger hosting username" text="This is the Hostinger hosting username, such as u123456789. Find it on Plan Details, under FTP Details, or on SSH Access. The email used to sign in to Hostinger is a different login." /></p>
          <p><input id="username" name="username" autoComplete="off" required={!selfManaged} placeholder={selfManaged ? "********" : undefined} /></p>
          <p className="label-row"><label htmlFor="token">Hostinger API token</label><FieldHelp label="Hostinger API token" text="In Hostinger, open Dev tools, then API, then API tokens, then New token. Set expiration to Never. Copy the token before leaving that page. Hostinger shows it once." /></p>
          <p><input id="token" name="token" type="password" autoComplete="off" required={!selfManaged} placeholder={selfManaged ? "********" : undefined} /></p>
          {domain ? <input type="hidden" name="domain" value={domain} /> : (
            <>
              <p><label htmlFor="domain">Domain</label></p>
              <p><input id="domain" name="domain" autoComplete="off" required /></p>
            </>
          )}
        </form>
        <p className="actions">
          <button type="submit" form="host-login-form">Save host login</button>
          {selfManaged ? <ConfirmSubmit action={removeHostLoginAction} id="host-login" label="Remove host login" question="Remove the host login from this site? Later updates will ask the coordinator to build the published core." /> : null}
        </p>
      </section>
      <p><Link href="/admin/status">Status</Link></p>
    </main>
  );
}
