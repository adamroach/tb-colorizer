#!/usr/bin/env node
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Runs the validation that addons.thunderbird.net runs on upload: Mozilla's addons-linter, at the version ATN pins in
// its package.json (read from GitHub each time), with the flags of devhub/tasks.py run_addons_linter() for a listed
// Experiment, and keeping only what ATN keeps. Then ATN's own manifest checks (atn_checks.py: strict_max_version for
// Experiments and the like), with its current code. Exits 1 on errors (ATN refuses the upload); warnings do not.
// Usage: node tools/lint.mjs [xpi]; default: the XPI for the current manifest version in dist/.
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ATN_PACKAGE = "https://raw.githubusercontent.com/thunderbird/addons-server/master/package.json";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { version } = JSON.parse(readFileSync(join(root, "addon", "manifest.json"), "utf8"));
const xpi = process.argv[2] ?? join(root, "dist", `colorizer-${version}-tb.xpi`);
if (!existsSync(xpi)) {
  console.error(`${xpi} does not exist: run make build first`);
  process.exit(2);
}

const res = await fetch(ATN_PACKAGE);
if (!res.ok) {
  console.error(`Cannot read ATN's package.json (${res.status} ${res.statusText}): ${ATN_PACKAGE}`);
  process.exit(2);
}
const spec = (await res.json()).dependencies?.["addons-linter"];
if (!spec) {
  console.error(`ATN's package.json names no addons-linter: ${ATN_PACKAGE}`);
  process.exit(2);
}

console.log(`addons-linter@${spec}, as ATN pins it`);
// --privileged: ATN adds it for Experiments. No --self-hosted: that is for unlisted add-ons only.
const run = spawnSync("npx", ["--yes", `addons-linter@${spec}`, "--boring", "--output=json", "--privileged", xpi],
  { encoding: "utf8", maxBuffer: 64 << 20 });
if (run.error || !run.stdout.trim()) {
  console.error(run.error?.message ?? run.stderr);
  process.exit(2);
}
const result = JSON.parse(run.stdout);

// ATN drops these after linting (devhub/utils.py remove_privileged_errors): they are about Firefox's privileged
// signing.
const IGNORED = new Set(["PRIVILEGED_FEATURES_REQUIRED", "MOZILLA_ADDONS_PERMISSION_REQUIRED"]);
const errors = result.errors.filter((m) => !IGNORED.has(m.code));
for (const [kind, list] of [["error", errors], ["warning", result.warnings], ["notice", result.notices]]) {
  for (const m of list) {
    const where = m.file ? `${m.file}${m.line ? `:${m.line}` : ""}${m.column ? `:${m.column}` : ""}: ` : "";
    console.log(`${kind}: ${where}${m.code}: ${m.message}`);
  }
}

// ATN's own checks, from devhub/views.py json_upload_detail(); they print "error: ..." lines.
console.log("ATN's manifest checks (files/utils.py parse_addon), from its master branch");
const checks = spawnSync("python3", ["-I", join(root, "tools", "atn_checks.py"), xpi], { stdio: "inherit" });
if (checks.status !== 0 && checks.status !== 1) process.exit(2);
const total = errors.length + checks.status;

const dropped = result.errors.length - errors.length;
console.log(`${total} errors, ${result.warnings.length} warnings, ${result.notices.length} notices` +
  (dropped ? ` (${dropped} errors ATN ignores left out)` : ""));
process.exit(total ? 1 : 0);
