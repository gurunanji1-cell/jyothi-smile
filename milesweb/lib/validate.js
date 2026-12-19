"use strict";

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function str(obj, key, max, min = 0) {
  const v = obj?.[key] ?? "";
  if (typeof v !== "string") throw new HttpError(422, `${key} must be text`);
  if (v.length < min || v.length > max) throw new HttpError(422, `${key} must be ${min}-${max} characters`);
  return v;
}

function int(obj, key, lo, hi, dflt) {
  const v = obj?.[key] ?? dflt;
  if (!Number.isInteger(v) || v < lo || v > hi) throw new HttpError(422, `${key} must be a whole number`);
  return v;
}

function list(obj, key, maxItems, mapItem) {
  const v = obj?.[key] ?? [];
  if (!Array.isArray(v) || v.length > maxItems) throw new HttpError(422, `${key} must be a list`);
  return v.map(mapItem);
}

const SETTINGS_FIELDS = {
  clinic_name: 120, tagline_en: 200, tagline_kn: 200, about_en: 3000, about_kn: 3000,
  dentist_name: 120, dentist_qualification: 200, dentist_experience: 10, dentist_bio_en: 3000, dentist_bio_kn: 3000,
  announcement_en: 500, announcement_kn: 500, phone: 40, whatsapp: 40, email: 120, address: 400, map_query: 300,
};

function settings(body) {
  const out = {};
  for (const [k, max] of Object.entries(SETTINGS_FIELDS)) out[k] = str(body, k, max);
  out.team_members = list(body, "team_members", 20, (m) => ({ name: str(m, "name", 120, 2), qualification: str(m, "qualification", 200) }));
  out.timings = list(body, "timings", 14, (t) => ({ days: str(t, "days", 80), hours: str(t, "hours", 120) }));
  return out;
}

const service = (b) => ({
  title_en: str(b, "title_en", 120, 1), title_kn: str(b, "title_kn", 200), desc_en: str(b, "desc_en", 1500),
  desc_kn: str(b, "desc_kn", 2000), icon: str(b, "icon", 40) || "sparkles", order: int(b, "order", -100000, 100000, 0),
});

const testimonial = (b) => ({
  name: str(b, "name", 100, 1), text: str(b, "text", 1500, 1), rating: int(b, "rating", 1, 5, 5), treatment: str(b, "treatment", 120),
});

const template = (b) => ({ name: str(b, "name", 80, 1), body: str(b, "body", 4000, 1) });

module.exports = { HttpError, str, settings, service, testimonial, template };
