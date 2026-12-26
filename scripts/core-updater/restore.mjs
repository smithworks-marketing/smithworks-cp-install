import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const hostVersion = process.argv[2] || "";
const here = path.dirname(fileURLToPath(import.meta.url));
process.chdir(here);
const config = JSON.parse(fs.readFileSync(path.join(here, "config.json"), "utf8"));
const coordinator = "/home/u141896888/domains/cp.smithworks.marketing/core-updater/switch.mjs";
if (!fs.existsSync(coordinator) || typeof config.domain !== "string") process.exit(1);
const result = spawnSync(process.execPath, [coordinator, config.domain, hostVersion], { cwd: here, encoding: "utf8", timeout: 90_000 });
process.exit(result.status === 0 ? 0 : 1);
