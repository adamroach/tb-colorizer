#!/usr/bin/env node
// This Source Code Form is subject to the terms of the Mozilla Public
// License, v. 2.0. If a copy of the MPL was not distributed with this
// file, You can obtain one at https://mozilla.org/MPL/2.0/.

// Packages addon/ into dist/colorizer-<version>-tb.xpi. No dependencies: writes a plain (stored + deflated) zip.
import { readFileSync, writeFileSync, renameSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { join, relative, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync, crc32 } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "addon");
const { version } = JSON.parse(readFileSync(join(src, "manifest.json"), "utf8"));

function* walk(dir) {
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith(".")) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

/** 1980-01-01, the earliest date a zip file can have. A fixed date makes builds identical. */
const ZIP_DATE = 0x0021;
const files = [], central = [];
let offset = 0;
for (const path of walk(src)) {
  const name = Buffer.from(relative(src, path).split(sep).join("/"));
  const data = readFileSync(path);
  const deflated = deflateRawSync(data, { level: 9 });
  const useDeflate = deflated.length < data.length;
  const body = useDeflate ? deflated : data;
  const crc = crc32(data);
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0); header.writeUInt16LE(20, 4); header.writeUInt16LE(0x0800, 6);
  header.writeUInt16LE(useDeflate ? 8 : 0, 8); header.writeUInt16LE(ZIP_DATE, 12); header.writeUInt32LE(crc, 14);
  header.writeUInt32LE(body.length, 18); header.writeUInt32LE(data.length, 22);
  header.writeUInt16LE(name.length, 26); header.writeUInt16LE(0, 28);
  files.push(header, name, body);
  const c = Buffer.alloc(46);
  c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8);
  c.writeUInt16LE(useDeflate ? 8 : 0, 10); c.writeUInt16LE(ZIP_DATE, 14); c.writeUInt32LE(crc, 16);
  c.writeUInt32LE(body.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(name.length, 28);
  c.writeUInt32LE(offset, 42);
  central.push(c, name);
  offset += header.length + name.length + body.length;
}
const centralBuf = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10);
end.writeUInt32LE(centralBuf.length, 12); end.writeUInt32LE(offset, 16);

mkdirSync(join(root, "dist"), { recursive: true });
const out = join(root, "dist", `colorizer-${version}-tb.xpi`);
// Replaced, not overwritten: a running Thunderbird may still have the last build open, and would call this one corrupt.
writeFileSync(`${out}.tmp`, Buffer.concat([...files, centralBuf, end]));
renameSync(`${out}.tmp`, out);
console.log(out);
