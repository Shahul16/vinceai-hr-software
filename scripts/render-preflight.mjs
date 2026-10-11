#!/usr/bin/env node
/**
 * Render deploy preflight.
 *
 * Every check here corresponds to a build failure that actually happened
 * while getting this repo to deploy. They are cheap to run and expensive to
 * rediscover on a red deploy, so they run in CI before the build.
 *
 *   pnpm preflight
 */
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
let failures = 0;
const fail = (msg) => { console.error(`  ✗ ${msg}`); failures++; };
const pass = (msg) => console.log(`  ✓ ${msg}`);

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next" || entry === ".next-dev" || entry === "dist") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(full)) out.push(full);
  }
  return out;
}

const sources = [...walk(join(root, "apps")), ...walk(join(root, "packages"))];

console.log("\nRender preflight\n");

// 1. Relative imports must not carry a .js extension. tsconfig uses
//    moduleResolution "Bundler"; Next's webpack cannot resolve the extension
//    and the build dies with "Module not found".
console.log("Imports");
{
  const bad = sources.filter((f) => /from ["']\.{1,2}\/[^"']+\.js["']/.test(readFileSync(f, "utf8")));
  bad.length
    ? bad.forEach((f) => fail(`${relative(root, f)} uses a .js extension on a relative import`))
    : pass("no .js extensions on relative imports");
}

// 2. Every @vw/* package a workspace imports must be in its package.json.
//    A missing one compiles locally via the workspace root and fails on a
//    clean install.
console.log("\nWorkspace dependencies");
{
  for (const pkgDir of ["apps/web", ...readdirSync(join(root, "packages")).map((p) => `packages/${p}`)]) {
    const pkgPath = join(root, pkgDir, "package.json");
    if (!existsSync(pkgPath)) continue;
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
    const declared = new Set(Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }));
    const used = new Set();
    for (const f of walk(join(root, pkgDir))) {
      for (const m of readFileSync(f, "utf8").matchAll(/from ["'](@vw\/[a-z-]+)["']/g)) used.add(m[1]);
    }
    const missing = [...used].filter((d) => !declared.has(d) && d !== `@vw/${pkg.name?.split("/")[1]}`);
    missing.length
      ? missing.forEach((d) => fail(`${pkgDir} imports ${d} but does not declare it`))
      : pass(`${pkgDir} declares every @vw/* package it imports`);
  }
}

// 3. Env must not be validated at import time — it makes the build need
//    production secrets.
console.log("\nBuild-time coupling");
{
  const envFile = join(root, "apps/web/lib/env.ts");
  const env = existsSync(envFile) ? readFileSync(envFile, "utf8") : "";
  /^const parsed = schema\.safeParse\(process\.env\);/m.test(env)
    ? fail("lib/env.ts validates at module scope — the build will need production secrets")
    : pass("env validation is lazy");

  const dbFile = join(root, "packages/db/src/index.ts");
  const db = existsSync(dbFile) ? readFileSync(dbFile, "utf8") : "";
  /^export const prisma\s*=\s*[\s\S]{0,80}new PrismaClient\(/m.test(db)
    ? fail("packages/db constructs PrismaClient at module scope — the build will need a generated client")
    : pass("Prisma client is lazy");
}

// 4. Config that the deploy depends on.
console.log("\nDeploy configuration");
{
  const cfgPath = join(root, "apps/web/next.config.mjs");
  const cfg = existsSync(cfgPath) ? readFileSync(cfgPath, "utf8") : "";
  cfg.includes("@node-rs/argon2")
    ? pass("native modules externalised in next.config")
    : fail("next.config does not externalise @node-rs/argon2 — webpack cannot parse a .node binary");

  cfg.includes("ignoreBuildErrors: false")
    ? pass("type errors fail the build")
    : fail("next.config may be ignoring type errors");

  if (!existsSync(join(root, "render.yaml"))) fail("render.yaml is missing");
  else {
    const y = readFileSync(join(root, "render.yaml"), "utf8");
    const gen = y.indexOf("prisma generate");
    const build = y.indexOf("pnpm --filter @vw/web build");
    gen !== -1 && build !== -1 && gen < build
      ? pass("prisma generate runs before next build")
      : fail("render.yaml must run `prisma generate` BEFORE `next build`");
    y.includes("healthCheckPath")
      ? pass("health check configured")
      : fail("render.yaml has no healthCheckPath");
    y.includes("migrate deploy") && y.includes("preDeployCommand")
      ? pass("migrations run in preDeployCommand, not the build")
      : fail("migrations should run in preDeployCommand — a build can be retried against live data");
  }

  existsSync(join(root, ".node-version"))
    ? pass(".node-version pinned")
    : fail(".node-version missing — Render will pick its own default");
}

// 5. Pages that read data must not be statically prerendered.
console.log("\nRendering mode");
{
  const pages = walk(join(root, "apps/web/app")).filter((f) => /page\.tsx$/.test(f));
  for (const f of pages) {
    const src = readFileSync(f, "utf8");
    const readsData = /currentContext|prisma|previewInvoice|list(Workers|OpenObligations)/.test(src);
    if (readsData && !/export const dynamic\s*=\s*"force-dynamic"/.test(src)) {
      fail(`${relative(root, f)} reads data but is not force-dynamic — it will be prerendered at build`);
    }
  }
  pass("data-backed pages are force-dynamic");
}

console.log(
  failures === 0
    ? "\nPreflight passed.\n"
    : `\nPreflight FAILED with ${failures} problem${failures === 1 ? "" : "s"}.\n`
);
process.exit(failures === 0 ? 0 : 1);
