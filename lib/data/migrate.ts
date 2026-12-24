import fs from "node:fs";
import path from "node:path";
import { createId, nowIso } from "./ids";
import { query } from "./db";

export async function migrate(directory = path.join(process.cwd(), "migrations")) {
  await query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      id varchar(36) NOT NULL,
      name varchar(255) NOT NULL,
      applied_at varchar(32) NOT NULL,
      PRIMARY KEY (id),
      UNIQUE KEY migration_name (name)
    )`,
  );
  const files = fs.readdirSync(directory).filter((file) => file.endsWith(".sql")).sort();
  const appliedRows = await query<Array<{ name: string }>>("SELECT name FROM schema_migrations");
  const applied = new Set(appliedRows.map((row) => row.name));
  const ran: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(directory, file), "utf8");
    const statements = sql.split(/;\s*(?:\n|$)/).map((part) => part.trim()).filter(Boolean);
    for (const statement of statements) await query(statement);
    await query("INSERT INTO schema_migrations (id, name, applied_at) VALUES (?, ?, ?)", [createId(), file, nowIso()]);
    ran.push(file);
  }
  return ran;
}

if (process.argv[1]?.endsWith("migrate.ts")) {
  migrate().then((ran) => {
    console.log(ran.length ? `Applied ${ran.join(", ")}` : "Migrations already applied");
    process.exit(0);
  }).catch((error) => {
    console.error(error instanceof Error ? error.message : "Migration failed");
    process.exit(1);
  });
}
