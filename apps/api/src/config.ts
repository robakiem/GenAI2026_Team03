import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const apiRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = path.resolve(apiRoot, "..", "..");

// Optional local settings in the repo-root .env (see .env.example). Variables already set in the
// environment win, and a missing file is fine: every setting has a default.
const envFile = path.join(repoRoot, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

const defaultDatabaseFile = path.join(apiRoot, "prisma", "babki.db").replaceAll("\\", "/");

export const config = {
  port: Number(process.env.PORT ?? 3001),
  databaseUrl: process.env.DATABASE_URL ?? `file:${defaultDatabaseFile}`,
};
