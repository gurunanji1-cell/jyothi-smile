import asyncio
import hashlib
import hmac
import io
import logging
import os
import re
import secrets
import time
import uuid
from contextlib import suppress
from datetime import datetime, timezone
from html import escape
from pathlib import Path
from typing import List

import httpx
import requests
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from motor.motor_asyncio import AsyncIOMotorClient
from PIL import Image
from pydantic import BaseModel, Field
from pymongo import ASCENDING, IndexModel, ReturnDocument
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

try:
    from backend.clerk_auth import clerk_router, require_user
    from backend.seed_data import DEFAULT_SERVICES, DEFAULT_SETTINGS, GALLERY_SEED, WA_TEMPLATES
except ModuleNotFoundError:
    from clerk_auth import clerk_router, require_user
    from seed_data import DEFAULT_SERVICES, DEFAULT_SETTINGS, GALLERY_SEED, WA_TEMPLATES

client = AsyncIOMotorClient(os.environ['MONGO_URL'])
db = client[os.environ['DB_NAME']]
logger = logging.getLogger(__name__)

INDEXES: dict[str, list[IndexModel]] = {
    "services": [IndexModel([("id", ASCENDING)], name="id", unique=True), IndexModel([("order", ASCENDING)], name="order")],
    "testimonials": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "gallery": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "images": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "users": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True)],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI()
api = APIRouter(prefix="/api")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


# ---------- Roles ----------
ROLES = ["admin", "member"]
DEFAULT_ROLE = "member"
RETIRED_ROLES: dict = {}
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}
ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"
IN_ENV = {"env": {"$in": [ENV, None]}}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role, role)
    return role if role in ROLES else DEFAULT_ROLE


def _clerk_user(user_id: str) -> dict:
    r = requests.get(f"https://api.clerk.com/v1/users/{user_id}", timeout=10,
                     headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "emergent-app"})
    r.raise_for_status()
    return r.json()


def _is_admin_email(data: dict) -> bool:
    admins = {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}
    return any(e["email_address"].lower() in admins and (e.get("verification") or {}).get("status") == "verified"
               for e in data["email_addresses"])


async def current_member(user: dict = Depends(require_user)) -> dict:
    uid = user["user_id"]
    member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    if member is None or not member.get("role"):
        data = await asyncio.to_thread(_clerk_user, uid)
        role = "admin" if _is_admin_email(data) else DEFAULT_ROLE
        email = (data.get("email_addresses") or [{}])[0].get("email_address", "")
        await db.users.update_one({"user_id": uid, "role": {"$in": [None, ""]}}, {"$set": {"role": role}})
        member = await db.users.find_one_and_update(
            {"user_id": uid}, {"$setOnInsert": {"user_id": uid, "role": role, "email": email, "created_at": now_iso()}},
            upsert=True, projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if member.get("env") != ENV:
        await db.users.update_one({"user_id": uid}, {"$set": {"env": ENV}})
    return {**member, "env": ENV, "role": effective_role(member["role"]), "session_id": user.get("session_id") or ""}


def require_role(*roles: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if member["role"] not in roles:
            raise HTTPException(status_code=403, detail="Not allowed")
        return member
    return check


admin_role = require_role("admin")

# ---------- Admin 2FA (email code) + inactivity timeout ----------
IDLE_SECONDS = 15 * 60
MAX_CODE_FAILS = 5
LOCK_SECONDS = 15 * 60
EMAIL_BASE_URL = "https://integrations.emergentagent.com"


def _ts() -> float:
    return time.time()


async def admin_only(member: dict = Depends(admin_role)) -> dict:
    sid = member.get("session_id")
    sess = await db.admin_sessions.find_one({"sid": sid, "user_id": member["user_id"]}, {"_id": 0}) if sid else None
    if not sess or not sess.get("verified"):
        raise HTTPException(401, "2fa_required")
    if _ts() - sess.get("last_active", 0) > IDLE_SECONDS:
        await db.admin_sessions.delete_one({"sid": sid})
        raise HTTPException(401, "idle_timeout")
    await db.admin_sessions.update_one({"sid": sid}, {"$set": {"last_active": _ts()}})
    return member


def _hash_code(code: str, sid: str) -> str:
    return hashlib.sha256(f"{sid}:{code}:{os.environ['CLERK_SECRET_KEY']}".encode()).hexdigest()


def _mask(email: str) -> str:
    name, _, dom = email.partition("@")
    return f"{name[:2]}***@{dom}" if dom else "your email"


async def _lock_left(user_id: str) -> int:
    u = await db.users.find_one({"user_id": user_id}, {"_id": 0, "twofa_locked_until": 1})
    return max(0, int((u or {}).get("twofa_locked_until", 0) - _ts()))


async def _send_code_email(to: str, code: str) -> None:
    name = os.environ["EMAIL_FROM_NAME"]
    html = (f'<table role="presentation" width="100%"><tr><td style="padding:24px;font-family:Arial,sans-serif;color:#0f172a">'
            f'<p>Your {escape(name)} admin dashboard sign-in code is:</p>'
            f'<p style="font-size:28px;font-weight:bold;letter-spacing:6px">{escape(code)}</p>'
            f'<p>The code expires in 10 minutes. If you did not try to sign in, you can ignore this email.</p>'
            f'<p style="font-size:12px;color:#888">Sent by {escape(name)}. We never ask for your password by email.</p>'
            f'</td></tr></table>')
    async with httpx.AsyncClient(timeout=30) as c:
        r = await c.post(f"{EMAIL_BASE_URL}/api/v1/email/send", headers={"X-Email-Key": os.environ["EMERGENT_EMAIL_KEY"]},
                         json={"to": [to], "subject": f"{name} admin sign-in code", "html": html, "from_name": name})
    if r.status_code >= 400:
        logger.error("2FA email failed: %s %s", r.status_code, r.text[:300])
        raise HTTPException(503, "Could not send the code email right now. Please try again shortly.")


@api.get("/2fa/status")
async def twofa_status(member: dict = Depends(admin_role)):
    sess = await db.admin_sessions.find_one({"sid": member.get("session_id")}, {"_id": 0})
    ok = bool(sess and sess.get("verified") and _ts() - sess.get("last_active", 0) <= IDLE_SECONDS)
    return {"verified": ok, "email": _mask(member.get("email", "")), "locked_seconds": await _lock_left(member["user_id"])}


@api.post("/2fa/send")
async def twofa_send(member: dict = Depends(admin_role)):
    sid, uid = member.get("session_id"), member["user_id"]
    if not sid or not member.get("email"):
        raise HTTPException(400, "No email on this account")
    if left := await _lock_left(uid):
        raise HTTPException(423, f"Too many wrong codes. Try again in {left // 60 + 1} minutes.")
    sess = await db.admin_sessions.find_one({"sid": sid}, {"_id": 0})
    if sess and _ts() - sess.get("sent_at", 0) < 45:
        raise HTTPException(429, "Please wait a few seconds before requesting another code.")
    code = f"{secrets.randbelow(1000000):06d}"
    await _send_code_email(member["email"], code)
    await db.admin_sessions.update_one({"sid": sid}, {"$set": {"sid": sid, "user_id": uid, "verified": False,
                                       "code_hash": _hash_code(code, sid), "expires": _ts() + 600, "sent_at": _ts()}}, upsert=True)
    return {"sent": True, "email": _mask(member["email"])}


class CodeIn(BaseModel):
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")


@api.post("/2fa/verify")
async def twofa_verify(body: CodeIn, member: dict = Depends(admin_role)):
    sid, uid = member.get("session_id"), member["user_id"]
    if left := await _lock_left(uid):
        raise HTTPException(423, f"Too many wrong codes. Try again in {left // 60 + 1} minutes.")
    sess = await db.admin_sessions.find_one({"sid": sid}, {"_id": 0})
    if not sess or not sess.get("code_hash") or _ts() > sess.get("expires", 0):
        raise HTTPException(400, "Code expired. Please request a new code.")
    if not hmac.compare_digest(sess["code_hash"], _hash_code(body.code, sid)):
        u = await db.users.find_one_and_update({"user_id": uid}, {"$inc": {"twofa_fails": 1}},
                                               projection={"_id": 0, "twofa_fails": 1}, return_document=ReturnDocument.AFTER)
        fails = (u or {}).get("twofa_fails", 1)
        if fails >= MAX_CODE_FAILS:
            await db.users.update_one({"user_id": uid}, {"$set": {"twofa_locked_until": _ts() + LOCK_SECONDS, "twofa_fails": 0}})
            await db.admin_sessions.delete_one({"sid": sid})
            raise HTTPException(423, "Too many wrong codes. The account is locked for 15 minutes.")
        raise HTTPException(400, f"Wrong code. {MAX_CODE_FAILS - fails} attempt(s) left.")
    await db.users.update_one({"user_id": uid}, {"$set": {"twofa_fails": 0}})
    await db.admin_sessions.update_one({"sid": sid}, {"$set": {"verified": True, "last_active": _ts()},
                                                       "$unset": {"code_hash": ""}})
    return {"verified": True}


@api.get("/me")
async def me(member: dict = Depends(current_member)):
    return {"user_id": member["user_id"], "email": member.get("email", ""), "role": member["role"]}


@api.get("/users")
async def list_users(admin: dict = Depends(admin_only)):
    people = await db.users.find(IN_ENV, {"_id": 0, "user_id": 1, "email": 1, "role": 1}).to_list(1000)
    return {"roles": [r for r in ROLES if RANK[r] <= RANK[admin["role"]]],
            "users": [{**p, "role": effective_role(p.get("role"))} for p in people]}


class RoleIn(BaseModel):
    role: str


@api.patch("/users/{user_id}/role")
async def set_role(user_id: str, body: RoleIn, admin: dict = Depends(admin_only)):
    if body.role not in ROLES or RANK[body.role] > RANK[admin["role"]]:
        raise HTTPException(status_code=403, detail="Not allowed")
    target = await db.users.find_one({"user_id": user_id, **IN_ENV}, {"_id": 0})
    if target is None:
        raise HTTPException(status_code=404, detail="Not found")
    if (effective_role(target.get("role")) == "admin" and body.role != "admin"
            and await db.users.count_documents({"role": "admin", **IN_ENV}) <= 1):
        raise HTTPException(status_code=409, detail="Keep at least one admin")
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": body.role}})
    return {"user_id": user_id, "role": body.role}


# ---------- Settings ----------
class Timing(BaseModel):
    days: str = Field(max_length=80)
    hours: str = Field(max_length=120)


class TeamMember(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    qualification: str = Field(default="", max_length=200)


class SettingsIn(BaseModel):
    clinic_name: str = Field(max_length=120)
    tagline_en: str = Field(max_length=200)
    tagline_kn: str = Field(max_length=200)
    about_en: str = Field(max_length=3000)
    about_kn: str = Field(max_length=3000)
    dentist_name: str = Field(max_length=120)
    dentist_qualification: str = Field(default="", max_length=200)
    dentist_experience: str = Field(max_length=10)
    dentist_bio_en: str = Field(max_length=3000)
    dentist_bio_kn: str = Field(max_length=3000)
    team_members: List[TeamMember] = []
    announcement_en: str = Field(default="", max_length=500)
    announcement_kn: str = Field(default="", max_length=500)
    phone: str = Field(max_length=40)
    whatsapp: str = Field(max_length=40)
    email: str = Field(max_length=120)
    address: str = Field(max_length=400)
    map_query: str = Field(max_length=300)
    timings: List[Timing]


async def get_settings_doc() -> dict:
    doc = await db.settings.find_one({"key": "site"}, {"_id": 0, "key": 0})
    s = {**DEFAULT_SETTINGS, **(doc or {})}
    s["team_members"] = [{"name": m, "qualification": ""} if isinstance(m, str) else m for m in s.get("team_members") or []]
    return s


@api.get("/site")
async def get_site():
    settings = await get_settings_doc()
    services = await db.services.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    return {"settings": settings, "services": services}


@api.put("/admin/settings")
async def update_settings(body: SettingsIn, _: dict = Depends(admin_only)):
    await db.settings.update_one({"key": "site"}, {"$set": body.model_dump()}, upsert=True)
    return await get_settings_doc()


# ---------- Services ----------
class ServiceIn(BaseModel):
    title_en: str = Field(min_length=1, max_length=120)
    title_kn: str = Field(default="", max_length=200)
    desc_en: str = Field(default="", max_length=1500)
    desc_kn: str = Field(default="", max_length=2000)
    icon: str = Field(default="sparkles", max_length=40)
    order: int = 0


@api.post("/admin/services")
async def create_service(body: ServiceIn, _: dict = Depends(admin_only)):
    slug = re.sub(r"[^a-z0-9]+", "-", body.title_en.lower()).strip("-") or new_id()[:8]
    doc = {**body.model_dump(), "id": new_id(), "slug": slug}
    await db.services.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.put("/admin/services/{sid}")
async def update_service(sid: str, body: ServiceIn, _: dict = Depends(admin_only)):
    doc = await db.services.find_one_and_update({"id": sid}, {"$set": body.model_dump()},
                                                projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if not doc:
        raise HTTPException(404, "Not found")
    return doc


@api.delete("/admin/services/{sid}")
async def delete_service(sid: str, _: dict = Depends(admin_only)):
    if (await db.services.delete_one({"id": sid})).deleted_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


# ---------- Images / Gallery ----------
async def store_image(file: UploadFile) -> str:
    raw = await file.read()
    if len(raw) > 12 * 1024 * 1024:
        raise HTTPException(413, "Image too large (max 12 MB)")
    try:
        img = Image.open(io.BytesIO(raw)).convert("RGB")
    except Exception:
        raise HTTPException(400, "Unsupported image file")
    img.thumbnail((1600, 1600))
    out = io.BytesIO()
    img.save(out, "WEBP", quality=84, method=6)
    iid = new_id()
    await db.images.insert_one({"id": iid, "data": out.getvalue(), "content_type": "image/webp", "created_at": now_iso()})
    return iid


@api.get("/images/{iid}")
async def get_image(iid: str):
    doc = await db.images.find_one({"id": iid})
    if not doc:
        raise HTTPException(404, "Not found")
    return Response(content=doc["data"], media_type=doc["content_type"],
                    headers={"Cache-Control": "public, max-age=604800"})


@api.get("/gallery")
async def list_gallery():
    return await db.gallery.find({}, {"_id": 0}).sort([("featured", -1), ("order", 1), ("created_at", -1)]).to_list(500)


@api.post("/admin/gallery")
async def upload_gallery(file: UploadFile = File(...), caption: str = Form(""), _: dict = Depends(admin_only)):
    iid = await store_image(file)
    doc = {"id": new_id(), "image_id": iid, "caption": caption[:200], "featured": False, "order": 1000, "created_at": now_iso()}
    await db.gallery.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.delete("/admin/gallery/{gid}")
async def delete_gallery(gid: str, _: dict = Depends(admin_only)):
    doc = await db.gallery.find_one_and_delete({"id": gid})
    if not doc:
        raise HTTPException(404, "Not found")
    if doc.get("image_id"):
        await db.images.delete_one({"id": doc["image_id"]})
    return {"ok": True}


@api.post("/admin/dentist-photo")
async def upload_dentist_photo(file: UploadFile = File(...), _: dict = Depends(admin_only)):
    old = (await get_settings_doc()).get("dentist_photo_id")
    iid = await store_image(file)
    await db.settings.update_one({"key": "site"}, {"$set": {"dentist_photo_id": iid}}, upsert=True)
    if old:
        await db.images.delete_one({"id": old})
    return {"dentist_photo_id": iid}


# ---------- Testimonials ----------
class TestimonialIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    text: str = Field(min_length=1, max_length=1500)
    rating: int = Field(default=5, ge=1, le=5)
    treatment: str = Field(default="", max_length=120)


@api.get("/testimonials")
async def list_testimonials():
    return await db.testimonials.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/admin/testimonials")
async def create_testimonial(body: TestimonialIn, _: dict = Depends(admin_only)):
    doc = {**body.model_dump(), "id": new_id(), "created_at": now_iso()}
    await db.testimonials.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.put("/admin/testimonials/{tid}")
async def update_testimonial(tid: str, body: TestimonialIn, _: dict = Depends(admin_only)):
    doc = await db.testimonials.find_one_and_update({"id": tid}, {"$set": body.model_dump()},
                                                    projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if not doc:
        raise HTTPException(404, "Not found")
    return doc


@api.delete("/admin/testimonials/{tid}")
async def delete_testimonial(tid: str, _: dict = Depends(admin_only)):
    if (await db.testimonials.delete_one({"id": tid})).deleted_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


# ---------- WhatsApp message templates (no patient data stored) ----------
class TemplateIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    body: str = Field(min_length=1, max_length=4000)


@api.get("/admin/templates")
async def list_templates(_: dict = Depends(admin_only)):
    return await db.wa_templates.find({}, {"_id": 0}).sort("order", 1).to_list(200)


@api.post("/admin/templates")
async def create_template(body: TemplateIn, _: dict = Depends(admin_only)):
    doc = {**body.model_dump(), "id": new_id(), "order": await db.wa_templates.count_documents({})}
    await db.wa_templates.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.put("/admin/templates/{tid}")
async def update_template(tid: str, body: TemplateIn, _: dict = Depends(admin_only)):
    doc = await db.wa_templates.find_one_and_update({"id": tid}, {"$set": body.model_dump()},
                                                    projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if not doc:
        raise HTTPException(404, "Not found")
    return doc


@api.delete("/admin/templates/{tid}")
async def delete_template(tid: str, _: dict = Depends(admin_only)):
    if (await db.wa_templates.delete_one({"id": tid})).deleted_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


# ---------- Content backup ----------
@api.get("/admin/backup")
async def backup(_: dict = Depends(admin_only)):
    return {
        "exported_at": now_iso(),
        "settings": await get_settings_doc(),
        "services": await db.services.find({}, {"_id": 0}).to_list(500),
        "gallery": await db.gallery.find({}, {"_id": 0}).to_list(500),
        "testimonials": await db.testimonials.find({}, {"_id": 0}).to_list(500),
        "templates": await db.wa_templates.find({}, {"_id": 0}).to_list(200),
    }


@api.get("/")
async def root():
    return {"message": "Trupti Dental Clinic API"}


app.include_router(api)
app.include_router(clerk_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')

PATIENT_COLLECTIONS = ["leads", "appointments", "patients", "chat_messages"]


async def seed():
    old = await db.settings.find_one({"key": "site"}, {"_id": 0})
    if old:
        renames = [("Dr. Shivraj B G", "Dr. Nagaraj B Gurunanji"), ("ಡಾ. ಶಿವರಾಜ್ ಬಿ ಜಿ", "ಡಾ. ನಾಗರಾಜ್ ಬಿ ಗುರುನಂಜಿ"),
                   ("Jyothi Dental Clinic", "Trupti Dental Clinic"), ("ಜ್ಯೋತಿ", "ತೃಪ್ತಿ")]
        fix = {}
        for k in ("clinic_name", "about_en", "about_kn", "map_query", "dentist_name", "dentist_bio_en", "dentist_bio_kn"):
            v = old.get(k) or ""
            for a, b in renames:
                v = v.replace(a, b)
            if v != (old.get(k) or ""):
                fix[k] = v
        if not old.get("v2_details"):
            fix.update({k: DEFAULT_SETTINGS[k] for k in ("dentist_experience", "phone", "whatsapp", "address", "map_query", "timings")})
            for k in ("dentist_bio_en", "dentist_bio_kn"):
                fix[k] = (fix.get(k) or old.get(k) or DEFAULT_SETTINGS[k]).replace("brings 20 years", "brings more than 25 years").replace("ಅವರು 20 ವರ್ಷಗಳ", "ಅವರು 25 ಕ್ಕೂ ಹೆಚ್ಚು ವರ್ಷಗಳ")
            fix["v2_details"] = True
        if not old.get("v3_map"):
            fix.update({"address": DEFAULT_SETTINGS["address"], "map_query": DEFAULT_SETTINGS["map_query"], "v3_map": True})
        if fix:
            await db.settings.update_one({"key": "site"}, {"$set": fix})
    if await db.services.count_documents({}) == 0:
        await db.services.insert_many([dict(s) for s in DEFAULT_SERVICES])
    if not await db.settings.find_one({"key": "templates_v3"}):
        await db.wa_templates.delete_many({})
        await db.wa_templates.insert_many([{"id": new_id(), "name": n, "body": b, "order": i} for i, (n, b) in enumerate(WA_TEMPLATES)])
        await db.settings.insert_one({"key": "templates_v3", "done": True})
    if not await db.settings.find_one({"key": "gallery_v1"}):
        old_imgs = [g["image_id"] async for g in db.gallery.find({"image_id": {"$nin": [None, ""]}}, {"image_id": 1})]
        await db.images.delete_many({"id": {"$in": old_imgs}})
        await db.gallery.delete_many({})
        await db.gallery.insert_many([{"id": new_id(), "src": f"/gallery/{f}", "image_id": "", "caption": c, "featured": i == 0,
                                       "order": i, "created_at": now_iso()} for i, (f, c) in enumerate(GALLERY_SEED)])
        await db.settings.insert_one({"key": "gallery_v1", "done": True})
    if not await db.settings.find_one({"key": "purge_patient_data_v1"}):
        for name in PATIENT_COLLECTIONS:
            await db[name].delete_many({})
        await db.settings.insert_one({"key": "purge_patient_data_v1", "done": True, "at": now_iso()})
    for old_role, new_role in RETIRED_ROLES.items():
        await db.users.update_many({"role": old_role}, {"$set": {"role": new_role}})


@app.on_event("startup")
async def startup():
    app.state.index_task = asyncio.create_task(ensure_indexes())
    await seed()


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
