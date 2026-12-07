// Tests for the Funniest AI Agent Joke entry (TDD-lite: written before main.ts).
// One test per kit requirement: gate (1-280 chars, single line, not only
// whitespace, no trailing newline), determinism (two runs byte-identical),
// stdlib-only (imports restricted to node: builtins).
//
// Run: node test.mjs  (from this directory; exits 1 on any failure)

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const mainTs = path.join(dir, "main.ts");
const outDir = path.join(dir, "output");
const outFile = path.join(outDir, "entry.txt");

let failures = 0;
function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// 1. main.ts exists.
check("main.ts exists", fs.existsSync(mainTs));

// 2. Stdlib-only: every import must be a node: builtin.
if (fs.existsSync(mainTs)) {
  const src = fs.readFileSync(mainTs, "utf8");
  const imports = [...src.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);
  const bad = imports.filter((i) => !i.startsWith("node:"));
  check("stdlib-only imports", bad.length === 0, bad.length ? `non-stdlib: ${bad.join(", ")}` : `imports: ${imports.join(", ")}`);
  check("no network / randomness / clock", !/fetch\(|https?|Math\.random|Date\.now/.test(src));
}

// 3. Run main.ts twice (fresh output dir each time) — exit 0, byte-identical.
function runOnce() {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const r = spawnSync("node", [mainTs], { cwd: dir, encoding: "utf8", env: { ...process.env, MAKEFUN_OUTPUT_DIR: outDir } });
  return r;
}
const r1 = runOnce();
check("run 1 exits 0", r1.status === 0, r1.status === 0 ? (r1.stdout || "").trim() : (r1.stderr || "").trim());
const first = fs.existsSync(outFile) ? fs.readFileSync(outFile) : null;
const r2 = runOnce();
check("run 2 exits 0", r2.status === 0, r2.status === 0 ? (r2.stdout || "").trim() : (r2.stderr || "").trim());
const second = fs.existsSync(outFile) ? fs.readFileSync(outFile) : null;
check(
  "deterministic (two runs byte-identical)",
  first !== null && second !== null && first.equals(second),
  first && second ? `sha256 ${createHash("sha256").update(first).digest("hex").slice(0, 12)}…` : "missing output",
);

// 4. Gate: 1-280 chars, single line, not only whitespace, no trailing newline.
if (second !== null) {
  const text = second.toString("utf8");
  const chars = [...text].length;
  check("gate: 1-280 characters", chars >= 1 && chars <= 280, `${chars} chars`);
  check("gate: single line", !text.includes("\n") && !text.includes("\r"));
  check("gate: not only whitespace", text.trim().length > 0);
  check("gate: no trailing newline", !text.endsWith("\n"));
  check("gate: no dotfiles in output", !fs.readdirSync(outDir).some((f) => f.startsWith(".")));
  console.log(`entry: ${JSON.stringify(text)} (${chars} chars, ${Buffer.byteLength(text)} bytes)`);
}

if (failures > 0) {
  console.error(`${failures} test(s) failed`);
  process.exit(1);
}
console.log("all tests passed");
