import { HeadingHelp } from "@/components/HeadingHelp";
import { SummaryButton } from "@/components/SummaryButton";
import Link from "next/link";
import { highestRoleRank } from "@/lib/data/operations";
import { roleRank } from "@/lib/data/permissions";
import {
  developmentScreenOpen,
  coreReleaseMissing,
  heldReleases,
  listDatabaseCopies,
  releaseFiles,
  releaseNeedsBuild,
  releaseNeedsDatabase,
  githubTagExists,
  publishRowOffered,
  repositoryTokenSet,
  serverAhead,
  tryPhase,
  updateWouldShow,
} from "@/lib/development-bench";
import { corePreviewOn, disabledCoreIds, installedCoreVersion, publishedCoreReleases } from "@/lib/development-core";
import { extensionIdForHeldItem } from "@/lib/development-settings";
import { enabledExtensionIds, installedExtensionIds } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";
import { extensionById } from "@/lib/extensions";
import { installedCatalog, readLocalReleases, readPublishedPointer } from "@/lib/status-files";
import { notFound, redirect } from "next/navigation";
import { backToPublishedAction, publishDevelopmentItemAction, restoreDatabaseCopyAction, saveDatabaseCopyAction, setCorePreviewAction, tryDevelopmentAction, unpublishCoreAction } from "./actions";

const ERRORS: Record<string, string> = {
  staff: "A staff account on this development site can try a release, put the published files back, and publish.",
  token: "This server cannot read the repository. A site can see an update and cannot apply it until a token is set.",
  major: "Testing is on. A major release stays on this site. Record it as a minor or a patch, or turn testing off, before it can be published.",
  tag: "The tag for this version is not on the repository. Nothing was published.",
  "public-tag": "The public install tag could not be created. Nothing was published.",
  "public-write": "The public install tag could not be created. The repository token can read that repository and cannot write a tag. Nothing was published.",
  "public-wait": "The public install tag is on the repository and cannot be downloaded yet. Nothing was published.",
  "public-mismatch": "The public install tag is already on the repository and is not the same as the files on this server. Nothing was published.",
  "public-pack": "The public install pack could not be made. Nothing was published.",
  "public-push": "The public install tag could not be pushed. Nothing was published.",
  build: "This needs a new application build. A client site receives it by deploying the client branch.",
  database: "Save a database copy before a release that changes the database. This screen does not try that release.",
  snapshot: "The published files have not been saved for this release yet.",
  published: "That release is already published. Status is where a site applies it.",
  held: "That release is already in development.",
  installed: "That core release is the installed version on this site. Unpublish stays off.",
  "not-ready": "That release is not on this server.",
};

const NOTICES: Record<string, string> = {
  trying: "The development files are on this server. The recorded version was not changed. Put the published files back from this page.",
  restored: "The published files are back on this server. The recorded version was not changed.",
  published: "That release is in the catalog. Status on every site that reads it can show the update. Applying it is still done from Status.",
  item: "That item is in the catalog. The others stay here. Status on every site that reads it can show the update. The recorded version stays put. Applying it is still done from Status.",
  database: "A database copy is saved on this server.",
  "database-restored": "The database copy is back. Saved content is at that moment.",
  "core-installed": "That core update stays in development. This site is using the installed version.",
  "core-development": "This site is using that development update. The installed version was not changed.",
  unpublished: "That core release is back in development. This site had not installed it.",
};

function shownError(error: string, file: string) {
  if (error === "match") return `The tag does not match ${file || "the files"} tested on this server. Nothing was published.`;
  if (error === "public-missing") return `The public install pack is missing ${file || "a file this release names"}. Nothing was published.`;
  if (error === "unnamed") return `This release does not name ${file || "a file that changed"}. Nothing was published.`;
  if (error === "unchanged") return `This release names ${file || "a file"} and that file did not change. Nothing was published.`;
  if (error === "history") return `The release history for ${file || "this version"} is not the same as the files on this server. Nothing was published.`;
  if (error === "picture") return "The public stylesheet does not include the picture frame styles. Nothing was published.";
  if (error === "height") return "Height (px) cannot be cleared and typed again. Nothing was published.";
  if (error === "previous") return "The previous version tag could not be read. Nothing was published.";
  return ERRORS[error] || "";
}

export default async function DevelopmentPage({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string; file?: string }> }) {
  if (!developmentScreenOpen()) notFound();
  const { person, caps } = await requireStaff();
  if (!caps.has("install.settings")) redirect("/admin");
  const staff = (await highestRoleRank(person.id)) >= roleRank("staff");
  const { error = "", notice = "", file: mismatched = "" } = await searchParams;
  const pointer = readPublishedPointer();
  const installedIds = await installedExtensionIds();
  const catalog = installedCatalog(await enabledExtensionIds(), process.cwd(), installedIds);
  const versionOf = (kind: string, id: string) => catalog.find((item) => item.kind === kind && item.id === id)?.version || "";
  const nameOf = (kind: string, id: string) => catalog.find((item) => item.kind === kind && item.id === id)?.name || (kind === "extension" ? extensionById(id)?.name : "") || id;
  const releases = heldReleases();
  const installedCore = installedCoreVersion();
  const disabled = await disabledCoreIds();
  const preview = corePreviewOn({
    development: true,
    installed: installedCore,
    held: releases.flatMap((release) => release.items.filter((item) => item.kind === "core").map((item) => ({ id: release.id, version: item.version }))),
    disabled,
  });
  const canUnpublish = publishedCoreReleases(readLocalReleases(), installedCore);
  const copies = listDatabaseCopies();
  const token = repositoryTokenSet();
  const tagReady = new Map<string, boolean>();
  if (token) {
    await Promise.all([...new Set(releases.flatMap((release) => release.items.map((item) => item.version)))].map(async (version) => {
      tagReady.set(version, await githubTagExists(`v${version}`));
    }));
  }
  const rowReady = (level: "patch" | "minor" | "major", version: string) => publishRowOffered({ level, testing: pointer.testing, token, tagExists: tagReady.get(version) === true });
  const showPublish = staff && releases.some((release) => release.items.some((item) => rowReady(release.level, item.version)));
  return (
    <main>
      <HeadingHelp title="Development" text="This screen is only on the development site. While a core update is here, this site shows that update so it can be tested. Use the installed version leaves the update here and shows the installed core. After publish, this site shows the installed core until Update. Unpublish is available when this site has not installed that core release. Try does not change the recorded version." />
      {shownError(error, mismatched) ? <p className="error">{shownError(error, mismatched)}</p> : null}
      {NOTICES[notice] ? <p>{NOTICES[notice]}</p> : null}
      <p>Published release {pointer.version}. Tag {pointer.tag}. {serverAhead() ? "The copy on this server is ahead of that release." : "The copy on this server matches that release."} {repositoryTokenSet() ? "This server can read the repository." : "This server cannot read the repository. A site can see an update and cannot apply it until a token is set."}</p>
      {pointer.testing ? <p>Testing is on. A major release stays on this site, even after it is marked published. Record it as a minor or a patch, or turn testing off, before other sites can see it.</p> : null}
      <p>Putting core work back means deploying {pointer.tag}. This screen does not restart the site.</p>
      {!staff ? <p>A staff account on this development site can try a release, put the published files back, and publish.</p> : null}
      <section>
        <h2>Database copies</h2>
        <p>A release that changes the database is not tried here. Save a copy first. Putting a copy back returns saved content on this development site to that moment.</p>
        {staff ? (
          <form action={saveDatabaseCopyAction}>
            <p className="actions"><button type="submit">Save a database copy</button></p>
          </form>
        ) : null}
        {copies.length ? (
          <ul>
            {copies.map((copy) => (
              <li key={copy.id}>
                {copy.created.slice(0, 16).replace("T", " ")}
                {staff ? (
                  <form action={restoreDatabaseCopyAction}>
                    <input type="hidden" name="copyId" value={copy.id} />
                    <button type="submit">Put this database copy back</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : <p>No database copy is saved from this screen yet.</p>}
      </section>
      <section>
        <h2>Not published yet</h2>
        {shownError(error, mismatched) ? <p className="error">{shownError(error, mismatched)}</p> : null}
        {NOTICES[notice] ? <p>{NOTICES[notice]}</p> : null}
        {serverAhead() && coreReleaseMissing(readLocalReleases()) ? <p>Application changes on this server are not registered. A core item in releases/held is how a client site receives them.</p> : null}
        {staff && !token ? <p>Publish is off until this server can read the repository.</p> : null}
        <div className="table-scroll"><table className="data-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Kind</th>
              <th>Installed</th>
              <th>Development</th>
              <th>Importance</th>
              <th>Summary</th>
              <th>Edit</th>
              {showPublish ? <th>Publish</th> : null}
            </tr>
          </thead>
          <tbody>
            {releases.flatMap((release) => release.items.map((item) => {
              const installedVersion = versionOf(item.kind, item.id);
              const recorded = /^\d+\.\d+\.\d+$/.test(installedVersion) ? installedVersion : "";
              const shows = recorded ? updateWouldShow(recorded, item.version) : true;
              return (
                <tr key={`${release.id}:${item.kind}:${item.id}`}>
                  <td>{nameOf(item.kind, item.id)}</td>
                  <td>{item.kind === "core" ? "Core" : item.kind === "theme" ? "Theme" : item.kind === "module" ? "Module" : "Extension"}</td>
                  <td>{recorded || "not recorded"}</td>
                  <td>{item.version}{shows ? "" : ". Status will not show an update after publish."}</td>
                  <td>{item.importance === "critical" ? "Critical" : item.importance === "optional" ? "Optional" : "Recommended"}</td>
                  <td><SummaryButton title={nameOf(item.kind, item.id)} summary={[item.summary, ...item.risks].filter(Boolean).join(" ")} /></td>
                  <td>{extensionIdForHeldItem(item.kind, item.id) ? <Link href={`/admin/development/extensions/${item.id}`}>Edit</Link> : null}</td>
                  {showPublish ? (
                    <td>
                      {rowReady(release.level, item.version) ? (
                        <form action={publishDevelopmentItemAction} className="table-actions">
                          <input type="hidden" name="releaseId" value={release.id} />
                          <input type="hidden" name="itemKind" value={item.kind} />
                          <input type="hidden" name="itemId" value={item.id} />
                          <button type="submit">Publish</button>
                        </form>
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              );
            }))}
          </tbody>
        </table></div>
        {preview ? <p>Admin pages on this site are showing the development update.</p> : <p>Admin pages on this site are showing the installed version.</p>}
        {releases.length ? null : <p>A development release is a JSON file in releases/held. The same fields as a published release. Other sites do not read that folder.</p>}
        {releases.length ? releases.map((release) => {
          const phase = tryPhase(process.cwd(), release.id);
          const build = releaseNeedsBuild(release);
          const database = releaseNeedsDatabase(release);
          return (
            <section key={release.id}>
              <h3>{release.version} · {release.level}</h3>
              <p>{releaseFiles(release).length} files. {phase === "trying" ? "The development files are the ones on this server." : phase === "published-files" ? "The published files are the ones on this server." : "Try saves the published files, then leaves the development files in place."}</p>
              {build ? <p>This needs a new application build. A client site receives it by deploying the client branch.</p> : null}
              {database ? <p>This release changes the database. Save a database copy above. This screen does not try the release.</p> : null}
              {release.level === "major" && pointer.testing ? <p>Testing is on. Publishing this major release would leave it on this site.</p> : null}
              <p>Edit opens the development settings for that extension. This site uses those settings instead of the settings on Extensions. Publishing copies them into the current version.</p>
              <p>Publish appears on a row when this server can read the repository. It lists that item. The other items stay here. The recorded version stays put. The tag still has to exist, and it has to match the files tested here. Status then shows the update, including on this site, when the installed version is still older.{build ? " A core build is deployed from the client branch. Status records the installed version when this server is already running that Next.js version and the other files in the release are the files on this server." : ""}</p>
              {release.items.some((item) => item.kind === "core") ? <p>{disabled.includes(release.id) ? "This site is using the installed version. This update stays in development." : "This site is using this development update. The installed version stays put."}</p> : null}
              {staff && release.items.some((item) => item.kind === "core") ? (
                <form action={setCorePreviewAction}>
                  <input type="hidden" name="releaseId" value={release.id} />
                  <input type="hidden" name="disabled" value={disabled.includes(release.id) ? "no" : "yes"} />
                  <p className="actions"><button type="submit">{disabled.includes(release.id) ? "Use this development update" : "Use the installed version"}</button></p>
                </form>
              ) : null}
              {staff && !build && !database ? (
                <form action={phase === "trying" ? backToPublishedAction : tryDevelopmentAction}>
                  <input type="hidden" name="releaseId" value={release.id} />
                  <p className="actions"><button type="submit">{phase === "trying" ? "Put the published files back" : "Try on this site"}</button></p>
                </form>
              ) : null}
            </section>
          );
        }) : null}
      </section>
      {canUnpublish.length ? (
        <section>
          <h2>Published, not installed here</h2>
          <p>Unpublish puts that core release back in development. It is offered when the installed core on this site is older than the release.</p>
          <ul>
            {canUnpublish.map((release) => (
              <li key={release.id}>
                Core {release.version}
                {staff ? (
                  <form action={unpublishCoreAction}>
                    <input type="hidden" name="releaseId" value={release.id} />
                    <button type="submit">Unpublish</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
