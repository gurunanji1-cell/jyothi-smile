"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const express = require("express");
const multer = require("multer");
const store = require("./lib/store");
const auth = require("./lib/auth");
const v = require("./lib/validate");

store.init();

const app = express();
const api = express.Router();
const PUBLIC = path.join(__dirname, "public");
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } });
const newId = () => crypto.randomUUID();
const nowIso = () => new Date().toISOString();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  if (req.secure) res.set("Strict-Transport-Security", "max-age=31536000");
  next();
});
app.use("/api", express.json({ limit: "200kb" }));

// Blocks cross-site form posts: browsers only send this custom header from our own pages.
api.use((req, _res, next) => {
  if (req.method !== "GET" && req.get("X-TDC") !== "1") return next(new v.HttpError(403, "Forbidden"));
  next();
});

// ---------- Auth ----------
api.post("/auth/login", wrap(auth.login));
api.post("/auth/verify", wrap(auth.verify));
api.get("/auth/me", auth.me);
api.post("/auth/logout", auth.logout);

// ---------- Public content ----------
const sortGallery = (items) => [...items].sort((a, b) =>
  (b.featured - a.featured) || (a.order - b.order) || String(b.created_at).localeCompare(String(a.created_at)));

api.get("/", (_req, res) => res.json({ message: "Trupti Dental Clinic API" }));
api.get("/site", (_req, res) => {
  const c = store.read();
  res.json({ settings: c.settings, services: [...c.services].sort((a, b) => a.order - b.order) });
});
api.get("/gallery", (_req, res) => res.json(sortGallery(store.read().gallery)));
api.get("/testimonials", (_req, res) =>
  res.json([...store.read().testimonials].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))));

const IMAGE_ID = /^[0-9a-f-]{36}\.(webp|jpg|png)$/;
api.get("/images/:id", (req, res, next) => {
  if (!IMAGE_ID.test(req.params.id)) return next(new v.HttpError(404, "Not found"));
  res.sendFile(path.join(store.UPLOADS, req.params.id), { maxAge: "7d" }, (err) => err && next(new v.HttpError(404, "Not found")));
});

// ---------- Admin ----------
const admin = express.Router();
admin.use(auth.requireAdmin);

admin.put("/settings", (req, res) => {
  const body = v.settings(req.body);
  res.json(store.update((c) => (c.settings = { ...c.settings, ...body })));
});

function crud(name, collection, parse, extra = () => ({})) {
  admin.post(`/${name}`, (req, res) => {
    const doc = { ...parse(req.body), id: newId(), created_at: nowIso() };
    res.json(store.update((c) => {
      Object.assign(doc, extra(doc, c));
      c[collection].push(doc);
      return doc;
    }));
  });
  admin.put(`/${name}/:id`, (req, res) => {
    const body = parse(req.body);
    res.json(store.update((c) => {
      const doc = c[collection].find((d) => d.id === req.params.id);
      if (!doc) throw new v.HttpError(404, "Not found");
      return Object.assign(doc, body);
    }));
  });
  admin.delete(`/${name}/:id`, (req, res) => {
    store.update((c) => {
      const i = c[collection].findIndex((d) => d.id === req.params.id);
      if (i < 0) throw new v.HttpError(404, "Not found");
      c[collection].splice(i, 1);
    });
    res.json({ ok: true });
  });
}

const slugify = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
crud("services", "services", v.service, (doc) => ({ slug: slugify(doc.title_en) || doc.id.slice(0, 8) }));
crud("testimonials", "testimonials", v.testimonial);
crud("templates", "templates", v.template, (_doc, c) => ({ order: c.templates.length }));
admin.get("/templates", (_req, res) => res.json([...store.read().templates].sort((a, b) => a.order - b.order)));

function imageType(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

function saveImage(file) {
  if (!file) throw new v.HttpError(400, "Please choose an image");
  const ext = imageType(file.buffer);
  if (!ext) throw new v.HttpError(400, "Unsupported image file. Use JPG, PNG or WebP.");
  const id = `${newId()}.${ext}`;
  fs.writeFileSync(path.join(store.UPLOADS, id), file.buffer, { mode: 0o600 });
  return id;
}

const removeImage = (id) => id && IMAGE_ID.test(id) && fs.rmSync(path.join(store.UPLOADS, id), { force: true });

admin.post("/gallery", upload.single("file"), (req, res) => {
  const doc = { id: newId(), image_id: saveImage(req.file), src: "", caption: v.str(req.body, "caption", 200),
    featured: false, order: 1000, created_at: nowIso() };
  res.json(store.update((c) => (c.gallery.push(doc), doc)));
});

admin.delete("/gallery/:id", (req, res) => {
  const doc = store.update((c) => {
    const i = c.gallery.findIndex((g) => g.id === req.params.id);
    if (i < 0) throw new v.HttpError(404, "Not found");
    return c.gallery.splice(i, 1)[0];
  });
  removeImage(doc.image_id);
  res.json({ ok: true });
});

admin.post("/dentist-photo", upload.single("file"), (req, res) => {
  const id = saveImage(req.file);
  const old = store.update((c) => {
    const prev = c.settings.dentist_photo_id;
    c.settings.dentist_photo_id = id;
    return prev;
  });
  removeImage(old);
  res.json({ dentist_photo_id: id });
});

admin.get("/backup", (_req, res) => {
  const { settings, services, gallery, testimonials, templates } = store.read();
  res.json({ exported_at: nowIso(), settings, services, gallery, testimonials, templates });
});

api.use("/admin", admin);
api.use((_req, _res, next) => next(new v.HttpError(404, "Not found")));
app.use("/api", api);

// ---------- Website (built React app) ----------
app.use(express.static(PUBLIC, { index: false, redirect: false, maxAge: "7d" }));
app.get(/^(?!\/api\/).*/, (_req, res) => res.set("Cache-Control", "no-cache").sendFile(path.join(PUBLIC, "index.html")));

app.use((err, _req, res, _next) => {
  const status = err.status || (err.code === "LIMIT_FILE_SIZE" ? 413 : err.type === "entity.parse.failed" ? 400 : 500);
  if (status === 500) console.error(err);
  const detail = err.code === "LIMIT_FILE_SIZE" ? "Image too large (max 8 MB)" : status === 500 ? "Server error" : err.message;
  res.status(status).json({ detail });
});

app.listen(process.env.PORT || 3000, () => console.log(`Trupti Dental Clinic site running on port ${process.env.PORT || 3000}`));
