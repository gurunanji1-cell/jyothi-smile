import json
import os
from pathlib import Path

from dotenv import dotenv_values
from pymongo import MongoClient

env = {**dotenv_values("/app/backend/.env"), **os.environ}
db = MongoClient(env["MONGO_URL"])[env["DB_NAME"]]
INTERNAL = {"key", "v2_details", "v3_map"}

settings = {k: v for k, v in (db.settings.find_one({"key": "site"}, {"_id": 0}) or {}).items() if k not in INTERNAL}
if db.images.count_documents({}):
    raise SystemExit("Uploaded images exist in the database; export them before building the MilesWeb seed.")
settings["dentist_photo_id"] = ""
content = {
    "settings": settings,
    "services": list(db.services.find({}, {"_id": 0}).sort("order", 1)),
    "gallery": list(db.gallery.find({}, {"_id": 0})),
    "testimonials": list(db.testimonials.find({}, {"_id": 0})),
    "templates": list(db.wa_templates.find({}, {"_id": 0}).sort("order", 1)),
}
out = Path("/app/milesweb/seed/content.json")
out.write_text(json.dumps(content, indent=2, ensure_ascii=False))
print("wrote", out, {k: len(v) for k, v in content.items() if isinstance(v, list)})
