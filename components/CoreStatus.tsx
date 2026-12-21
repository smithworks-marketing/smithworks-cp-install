import Link from "next/link";
import { coreInstallerReady, type StatusRow } from "@/lib/status";
import { CORE_PACKAGE_FOLDER, corePackageDownloadUrl, corePackageName, integratedCoreReady, uploadedCorePackage } from "@/lib/core-package";
import "./core-build.css";

export function CoreStatus({ row }: { row: StatusRow }) {
  const ready = coreInstallerReady(row.installed, row.available);
  const update = row.candidates[0];
  const integrated = integratedCoreReady();
  const uploaded = update ? uploadedCorePackage(update.version) : { ok: false as const, reason: "" };
  return (
    <section className="panel core-status">
      <h2>Core</h2>
      <p>Installed {row.installed}. {ready ? `Available ${row.available}.` : "No core update is waiting."}</p>
      {ready && update ? <p>{update.summary}</p> : null}
      {ready && update && integrated ? <p><Link href="/admin/core-update">Open the installer</Link> to update Core.</p> : null}
      {ready && update && !integrated && !uploaded.ok ? (
        <p>Download <a href={corePackageDownloadUrl(update.version)}>core {update.version}</a> and upload {corePackageName(update.version)} to {CORE_PACKAGE_FOLDER} beside this site. Then <Link href="/admin/core-update">open the installer</Link>.</p>
      ) : null}
      {ready && update && uploaded.ok ? <p>The uploaded package is ready. <Link href="/admin/core-update">Open the installer</Link> and choose Update now.</p> : null}
      <details className="core-rollback">
        <summary>Roll back</summary>
        <p><Link href="/admin/core-update">Open roll back</Link>. This builds the previous published core. The database stays as it is.</p>
      </details>
    </section>
  );
}
