import { cp, mkdtemp, readdir, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, execFileSync } from "node:child_process";

// Never let Next load this checkout's .env.local or let test mutations reach a service.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const destination = await mkdtemp(path.join(tmpdir(), "leedswire-regression-"));
const excluded = new Set([".git", ".next", ".test-build", "test-results", "playwright-report", "node_modules", ".vercel", ".aws", ".codex", ".agents"]);
for (const entry of await readdir(root)) {
  if (excluded.has(entry) || entry.startsWith(".env") || entry.endsWith(".tsbuildinfo")) continue;
  await cp(path.join(root, entry), path.join(destination, entry), {
    recursive: true, mode: constants.COPYFILE_FICLONE,
  });
}
console.log(`Isolated test copy: ${destination}`);
// A clean lockfile install avoids depending on stale/incomplete local node_modules.
// Registry access happens before the offline application environment is installed.
execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--cache", path.join(tmpdir(), "leedswire-npm-cache")], {
  cwd: destination, stdio: "inherit",
  env: { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR || tmpdir() },
});
const env = {
  PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR || tmpdir(),
  VERCEL: "1", TZ: "UTC", CI: "1", NEXT_TELEMETRY_DISABLED: "1", LEEDSWIRE_ISOLATED_TEST: "1", LEEDSWIRE_PREDICTOR_ENABLED: "true",
  LEEDSWIRE_ADMIN_PASSWORD: "e2e-admin", CRON_SECRET: "isolated-cron-only",
  LEEDSWIRE_MATCHDAY_MODE: "demo", LEEDSWIRE_MATCHDAY_LOCAL_DIR: path.join(destination, ".matchday-db"),
  LEEDSWIRE_GAME_STORE: "local", LEEDSWIRE_GAME_LOCAL_DIR: path.join(destination, ".game-db"),
  SUPABASE_URL: "https://fixture.invalid", SUPABASE_SERVICE_ROLE_KEY: "isolated-not-a-key",
  YOUTUBE_API_KEY: "isolated-not-a-key", FOOTBALLDATA_IO_KEY: "", API_FOOTBALL_KEY: "",
  LEEDSWIRE_PUSH_ENABLED: "false", LEEDSWIRE_FULLTIME_PUSH_ENABLED: "false",
  LEEDSWIRE_DAILY_BRIEF_PUSH_ENABLED: "false", VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "",
  VAPID_SUBJECT: "", NEXT_PUBLIC_GA_ID: "G-ISOLATED",
  NODE_OPTIONS: `--require=${JSON.stringify(path.join(destination, "tests/fixtures/offline-network.cjs"))}`,
};
await writeFile(path.join(destination, "isolation.json"), JSON.stringify({ source: root, createdAt: new Date().toISOString(), environmentNames: Object.keys(env) }, null, 2));
const args = process.argv.slice(2);
if (args[0] === "--prepare-only") process.exit(0);
const identity = args[0] === "--identity";
if (identity) { env.LEEDSWIRE_ADMIN_AUTH_MODE = "supabase"; env.LEEDSWIRE_ADMIN_PASSWORD = ""; }
const all = args[0] === "--all";
const commands = all ? [
  ["node_modules/typescript/bin/tsc", "-p", "tsconfig.test.json"],
  ...JSON.parse(await (await import("node:fs/promises")).readFile(path.join(destination, "package.json"), "utf8")).scripts.test.split(" && ").slice(1).map(command => command.split(" ").slice(1)),
  ["node_modules/eslint/bin/eslint.js"],
  ["scripts/validate-ad-assets.mjs"],
  ["node_modules/next/dist/bin/next", "build"],
  ["tests/production-smoke.mjs"],
  ["tests/production-demo-isolation.mjs"],
  ["node_modules/@playwright/test/cli.js", "test", ...args.slice(1)],
] : identity ? [["node_modules/@playwright/test/cli.js", "test", "tests/e2e/admin-identity.spec.ts", ...args.slice(1)]] : [args[0] === "--build" ? ["node_modules/next/dist/bin/next", "build"] : ["node_modules/@playwright/test/cli.js", "test", ...args]];
for (const command of commands) {
  const code = await new Promise(resolve => {
    const child = spawn(process.execPath, command, { cwd: destination, env, stdio: "inherit" });
    const stop = () => child.kill("SIGTERM");
    process.once("SIGINT", stop); process.once("SIGTERM", stop);
    child.on("exit", code => { process.removeListener("SIGINT", stop); process.removeListener("SIGTERM", stop); resolve(code ?? 1); });
    child.on("error", error => { console.error(error.message); resolve(1); });
  });
  if (code !== 0) { process.exitCode = code; break; }
}
