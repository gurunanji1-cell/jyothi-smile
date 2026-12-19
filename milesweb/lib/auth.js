"use strict";
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const QRCode = require("qrcode");
const store = require("./store");
const totp = require("./totp");
const { HttpError, str } = require("./validate");

const IDLE_MS = 15 * 60 * 1000;
const MAX_SESSION_MS = 12 * 60 * 60 * 1000;
const PRE_MS = 5 * 60 * 1000;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
const ISSUER = "Trupti Dental Clinic";

const sessions = new Map();
const pending = new Map();
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(16).toString("hex"), 10);

function cookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function setCookie(req, res, name, value, maxAgeMs) {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Strict", `Max-Age=${Math.floor(maxAgeMs / 1000)}`];
  if (req.secure) parts.push("Secure");
  res.append("Set-Cookie", parts.join("; "));
}

const token = () => crypto.randomBytes(32).toString("hex");

function getAdmin() {
  const admin = store.readAdmin();
  if (!admin?.password_hash) throw new HttpError(503, "The admin account is not set up yet. Run `npm run set-admin` on the server.");
  return admin;
}

function checkLock(admin) {
  const left = (admin.locked_until || 0) - Date.now();
  if (left > 0) throw new HttpError(423, `Too many failed attempts. Try again in ${Math.ceil(left / 60000)} minute(s).`);
}

function recordFailure(admin, what) {
  admin.fails = (admin.fails || 0) + 1;
  if (admin.fails >= MAX_FAILS) {
    admin.fails = 0;
    admin.locked_until = Date.now() + LOCK_MS;
    store.writeAdmin(admin);
    throw new HttpError(423, "Too many failed attempts. The account is locked for 15 minutes.");
  }
  store.writeAdmin(admin);
  throw new HttpError(401, `${what} ${MAX_FAILS - admin.fails} attempt(s) left.`);
}

async function login(req, res) {
  const admin = getAdmin();
  checkLock(admin);
  const username = str(req.body, "username", 100, 1).trim().toLowerCase();
  const password = str(req.body, "password", 200, 1);
  const nameOk = crypto.timingSafeEqual(
    crypto.createHash("sha256").update(username).digest(), crypto.createHash("sha256").update(admin.username).digest());
  const passOk = await bcrypt.compare(password, nameOk ? admin.password_hash : DUMMY_HASH);
  if (!nameOk || !passOk) recordFailure(admin, "Wrong username or password.");

  const pre = token();
  const entry = { exp: Date.now() + PRE_MS, secret: admin.totp_secret ? null : totp.generateSecret() };
  pending.set(pre, entry);
  setCookie(req, res, "tdc_pre", pre, PRE_MS);
  if (!entry.secret) return res.json({ step: "code" });
  const url = totp.otpauthUrl(entry.secret, admin.username, ISSUER);
  res.json({ step: "setup", secret: entry.secret, qr: await QRCode.toDataURL(url, { margin: 1, width: 220 }) });
}

function verify(req, res) {
  const admin = getAdmin();
  checkLock(admin);
  const pre = cookies(req).tdc_pre;
  const entry = pre && pending.get(pre);
  if (!entry || entry.exp < Date.now()) throw new HttpError(400, "Your sign-in step expired. Please enter your password again.");
  const code = str(req.body, "code", 6, 6);
  const secret = entry.secret || admin.totp_secret;
  const counter = totp.verify(secret, code, entry.secret ? 0 : admin.totp_last_counter || 0);
  if (counter === null) recordFailure(admin, "Wrong code.");

  pending.delete(pre);
  Object.assign(admin, { fails: 0, locked_until: 0, totp_last_counter: counter, last_login: new Date().toISOString() });
  if (entry.secret) admin.totp_secret = entry.secret;
  store.writeAdmin(admin);
  const sid = token();
  sessions.set(sid, { created: Date.now(), last: Date.now() });
  setCookie(req, res, "tdc_pre", "", 0);
  setCookie(req, res, "tdc_sid", sid, MAX_SESSION_MS);
  res.json({ ok: true });
}

function activeSession(req) {
  const sid = cookies(req).tdc_sid;
  const s = sid && sessions.get(sid);
  if (!s) return null;
  const now = Date.now();
  if (now - s.last > IDLE_MS || now - s.created > MAX_SESSION_MS) {
    sessions.delete(sid);
    return null;
  }
  s.last = now;
  return sid;
}

function requireAdmin(req, _res, next) {
  if (!activeSession(req)) return next(new HttpError(401, "idle_timeout"));
  next();
}

function me(req, res) {
  res.json({ authenticated: Boolean(activeSession(req)), setup: Boolean(store.readAdmin()?.password_hash) });
}

function logout(req, res) {
  sessions.delete(cookies(req).tdc_sid);
  setCookie(req, res, "tdc_sid", "", 0);
  res.json({ ok: true });
}

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of pending) if (v.exp < now) pending.delete(k);
  for (const [k, v] of sessions) if (now - v.last > IDLE_MS) sessions.delete(k);
}, 60 * 1000).unref();

module.exports = { login, verify, me, logout, requireAdmin };
