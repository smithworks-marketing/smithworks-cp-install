import { HeadingHelp } from "@/components/HeadingHelp";
import { listCompanies, listDataRows, listDataTables, scopeCompanyIds } from "@/lib/data/operations";
import { requireStaff } from "@/lib/session";
import { tableAction } from "../actions";

export default async function TablesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { person } = await requireStaff();
  const companyIds = await scopeCompanyIds(person.id);
  const companies = (await listCompanies()).filter((company) => company.status === "active" && companyIds.includes(company.id));
  const names = new Map(companies.map((company) => [company.id, company.name]));
  const tables = (await Promise.all(companyIds.map(async (companyId) => {
    const found = await listDataTables(companyId);
    return found.map((table) => ({ ...table, companyId, companyName: names.get(companyId) || "Organization" }));
  }))).flat();
  const rows = await Promise.all(tables.map(async (table) => ({ table, rows: await listDataRows(table.id, table.companyId) })));
  return (
    <main>
      <HeadingHelp title="Data tables" text="A table belongs to the organization chosen here. A table does not create a public page." />
      {error ? <p className="error">{error}</p> : null}
      <form action={tableAction} className="panel">
        <label htmlFor="table-organization">Organization</label>
        <select id="table-organization" name="companyId" defaultValue={companies[0]?.id || ""}>
          {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
        </select>
        <label htmlFor="name">Table name</label>
        <input id="name" name="name" required />
        <p className="actions"><button type="submit">Create table</button></p>
      </form>
      {rows.map(({ table, rows: records }) => (
        <section key={table.id} className="panel">
          <h2>{table.name}</h2>
          <p className="muted">{table.companyName}</p>
          <ul>{records.map((record) => <li key={record.id}>{record.values_json}</li>)}</ul>
          <form action={tableAction}>
            <input type="hidden" name="action" value="row" />
            <input type="hidden" name="tableId" value={table.id} />
            <input type="hidden" name="companyId" value={table.companyId} />
            <label htmlFor={`value-${table.id}`}>Value</label>
            <input id={`value-${table.id}`} name="value" />
            <button className="secondary" type="submit">Add row</button>
          </form>
        </section>
      ))}
      {!tables.length ? <p>No data tables yet.</p> : null}
    </main>
  );
}
