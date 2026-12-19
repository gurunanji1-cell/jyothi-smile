"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const DATA = path.join(ROOT, "data");
const UPLOADS = path.join(DATA, "uploads");
const BACKUPS = path.join(DATA, "backups");
const CONTENT = path.join(DATA, "content.json");
const ADMIN = path.join(DATA, "admin.json");
const SEED = path.join(ROOT, "seed", "content.json");
const KEEP_BACKUPS = 30;

function init() {
  for (const d of [DATA, UPLOADS, BACKUPS]) fs.mkdirSync(d, { recursive: true, mode: 0o700 });
  if (!fs.existsSync(CONTENT)) fs.copyFileSync(SEED, CONTENT);
}

function atomicWrite(file, obj) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file);
}

function snapshot() {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  fs.copyFileSync(CONTENT, path.join(BACKUPS, `content-${stamp}.json`));
  const files = fs.readdirSync(BACKUPS).filter((f) => f.startsWith("content-")).sort();
  for (const f of files.slice(0, Math.max(0, files.length - KEEP_BACKUPS))) fs.unlinkSync(path.join(BACKUPS, f));
}

let cache = null;
const read = () => (cache ??= JSON.parse(fs.readFileSync(CONTENT, "utf8")));

// Saves a changed copy of the content; the previous version is kept in data/backups.
function update(mutator) {
  const next = structuredClone(read());
  const result = mutator(next);
  snapshot();
  atomicWrite(CONTENT, next);
  cache = next;
  return result;
}

const readAdmin = () => (fs.existsSync(ADMIN) ? JSON.parse(fs.readFileSync(ADMIN, "utf8")) : null);
const writeAdmin = (admin) => atomicWrite(ADMIN, admin);

module.exports = { init, read, update, readAdmin, writeAdmin, UPLOADS, DATA };
