import mysql from "mysql2/promise";
import { loadDatabaseEnv } from "./env";

let pool: mysql.Pool | null = null;

export function getPool() {
  if (!pool) {
    loadDatabaseEnv();
    pool = mysql.createPool({
      host: process.env.DATABASE_HOST || "127.0.0.1",
      port: Number(process.env.DATABASE_PORT || 3306),
      database: process.env.DATABASE_NAME,
      user: process.env.DATABASE_USER,
      password: process.env.DATABASE_PASSWORD,
      connectionLimit: 8,
      charset: "utf8mb4",
      dateStrings: true,
      allowPublicKeyRetrieval: true,
      ssl: process.env.DATABASE_HOST && process.env.DATABASE_HOST !== "127.0.0.1" ? { rejectUnauthorized: false } : undefined,
    });
  }
  return pool;
}

export async function query<T = mysql.RowDataPacket[]>(sql: string, params: unknown[] = []) {
  const [rows] = await getPool().query(sql, params);
  return rows as T;
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
