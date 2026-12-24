import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import { OperationError } from "@/lib/data/operations";
import { clearSessionSecret, ensureSessionSecret, loadDatabaseEnv, savedDatabaseFile } from "@/lib/data/env";
import { closePool } from "@/lib/data/db";

export type DatabaseLogin = {
  host: string;
  port: string;
  database: string;
  user: string;
  password: string;
};

const NAME = /^[A-Za-z0-9_]{1,64}$/;
const HOST = /^[A-Za-z0-9.-]{1,253}$/;

export function databaseLocked() {
  return process.env.DATABASE_LOGIN_LOCKED === "1";
}

export function databaseConfigured() {
  loadDatabaseEnv();
  return Boolean(process.env.DATABASE_USER && process.env.DATABASE_PASSWORD && process.env.DATABASE_NAME);
}

export function readDatabaseForm(form: FormData): DatabaseLogin {
  return {
    host: String(form.get("host") || "").trim(),
    port: String(form.get("port") || "").trim(),
    database: String(form.get("database") || "").trim(),
    user: String(form.get("user") || "").trim(),
    password: String(form.get("password") || ""),
  };
}

export function databaseLoginError(login: DatabaseLogin) {
  if (!HOST.test(login.host)) return "Enter the database host.";
  const port = Number(login.port);
  if (!login.port || !Number.isInteger(port) || port < 1 || port > 65535) return "Enter the database port.";
  if (login.host !== "127.0.0.1" || login.port !== "3306") return "Use the database on this server.";
  if (!NAME.test(login.database)) return "Enter the database name.";
  if (!NAME.test(login.user)) return "Enter the database user.";
  if (!login.password || login.password.includes("\n") || login.password.includes("\r")) return "Enter the database password.";
  return "";
}

function connectionError(error: unknown): never {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code?: unknown }).code) : "";
  if (code === "ER_ACCESS_DENIED_ERROR" || code === "ER_ACCESS_DENIED_NO_PASSWORD_ERROR") {
    throw new OperationError("The database refused that login.");
  }
  if (code === "ER_BAD_DB_ERROR") throw new OperationError("That database was not found.");
  throw new OperationError("The database could not be reached.");
}

export async function testDatabase(login: DatabaseLogin) {
  const message = databaseLoginError(login);
  if (message) throw new OperationError(message);
  let connection: mysql.Connection;
  try {
    connection = await mysql.createConnection({
      host: login.host,
      port: Number(login.port),
      database: login.database,
      user: login.user,
      password: login.password,
      connectTimeout: 8000,
    });
  } catch (error) {
    connectionError(error);
  }
  try {
    await connection.query("SELECT 1");
  } catch (error) {
    connectionError(error);
  } finally {
    await connection.end();
  }
}

export function clearDatabaseLogin() {
  if (databaseLocked()) throw new OperationError("This site already has a database login.");
  const file = savedDatabaseFile();
  if (fs.existsSync(file)) fs.rmSync(file);
  clearSessionSecret();
  for (const key of ["DATABASE_HOST", "DATABASE_PORT", "DATABASE_NAME", "DATABASE_USER", "DATABASE_PASSWORD", "DATABASE_LOGIN_LOCKED"]) {
    delete process.env[key];
  }
}

export function writeDatabaseLogin(login: DatabaseLogin) {
  if (databaseLocked()) throw new OperationError("This site already has a database login.");
  const message = databaseLoginError(login);
  if (message) throw new OperationError(message);
  const file = savedDatabaseFile();
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const body = `# Database login saved by setup.\nHOST=${login.host}\nPORT=${login.port}\nDATABASE=${login.database}\nUSER=${login.user}\nPASSWORD=${login.password}\n`;
  fs.writeFileSync(file, body, { mode: 0o600 });
  process.env.DATABASE_HOST = login.host;
  process.env.DATABASE_PORT = login.port;
  process.env.DATABASE_NAME = login.database;
  process.env.DATABASE_USER = login.user;
  process.env.DATABASE_PASSWORD = login.password;
  ensureSessionSecret();
}

export async function useDatabase(login: DatabaseLogin) {
  await testDatabase(login);
  writeDatabaseLogin(login);
  await closePool();
}
