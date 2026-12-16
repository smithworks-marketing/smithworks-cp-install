import { readReportLayout } from "@/app/admin/analytics/actions";
import { AuditBoard } from "@/components/AuditBoard";
import { HeadingHelp } from "@/components/HeadingHelp";
import { listAudit, listCompanies } from "@/lib/data/operations";
import { requireStaff } from "@/lib/session";

const COLUMNS = ["at", "action", "target", "result", "organization"];

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ action?: string; company?: string }> }) {
  const { person } = await requireStaff();
  const query = await searchParams;
  const [rows, companies] = await Promise.all([
    listAudit({ action: query.action || undefined, companyId: query.company || undefined }),
    listCompanies(),
  ]);
  const names = new Map(companies.map((company) => [company.id, company.name]));
  const layout = await readReportLayout(person.id, "audit", COLUMNS, "at", "desc");
  const table = rows.map((row) => ({
    id: String(row.id),
    at: String(row.at || ""),
    action: String(row.action || ""),
    target: String(row.target_type || ""),
    result: String(row.result || ""),
    organization: names.get(String(row.company_id || "")) || "",
  }));
  return (
    <main>
      <HeadingHelp title="App Analytics" text="This is the log of admin actions. A row cannot be changed. Columns can be shown, hidden, sorted, and reordered. That layout is saved for you." />
      <form method="get" className="panel">
        <label htmlFor="action">Action</label>
        <input id="action" name="action" defaultValue={query.action || ""} />
        <label htmlFor="company">Organization</label>
        <select id="company" name="company" defaultValue={query.company || ""}>
          <option value="">All</option>
          {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
        </select>
        <p className="actions"><button className="secondary" type="submit">Filter</button></p>
      </form>
      <AuditBoard rows={table} layout={layout} />
    </main>
  );
}
