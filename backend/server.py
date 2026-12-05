import asyncio
import csv
import io
import json
import logging
import os
import re
import uuid
from contextlib import suppress
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Literal, Optional

import requests
from dotenv import load_dotenv
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import Response, StreamingResponse
from motor.motor_asyncio import AsyncIOMotorClient
from PIL import Image
from pydantic import BaseModel, Field
from pymongo import ASCENDING, DESCENDING, IndexModel, ReturnDocument
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

try:
    from backend.clerk_auth import clerk_router, require_user
    from backend.seed_data import DEFAULT_SERVICES, DEFAULT_SETTINGS
except ModuleNotFoundError:
    from clerk_auth import clerk_router, require_user
    from seed_data import DEFAULT_SERVICES, DEFAULT_SETTINGS

from emergentintegrations.llm.chat import LlmChat, StreamDone, TextDelta, UserMessage

client = AsyncIOMotorClient(os.environ['MONGO_URL'])
db = client[os.environ['DB_NAME']]
logger = logging.getLogger(__name__)

INDEXES: dict[str, list[IndexModel]] = {
    "leads": [IndexModel([("id", ASCENDING)], name="id", unique=True),
              IndexModel([("created_at", DESCENDING)], name="created_desc"),
              IndexModel([("status", ASCENDING)], name="status")],
    "appointments": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                     IndexModel([("created_at", DESCENDING)], name="created_desc"),
                     IndexModel([("status", ASCENDING)], name="status")],
    "services": [IndexModel([("id", ASCENDING)], name="id", unique=True), IndexModel([("order", ASCENDING)], name="order")],
    "testimonials": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "gallery": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "images": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "users": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True)],
    "chat_messages": [IndexModel([("session_id", ASCENDING), ("created_at", ASCENDING)], name="session_time")],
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


_HITS: dict = defaultdict(deque)


def throttle(limit: int, window: int = 600):
    def check(request: Request):
        ip = (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "")).split(",")[0].strip()
        key, now = f"{request.url.path}:{ip}", time.time()
        q = _HITS[key]
        while q and q[0] < now - window:
            q.popleft()
        if len(q) >= limit:
            raise HTTPException(429, "Too many requests. Please try again later or contact us on WhatsApp.")
        q.append(now)
    return check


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
    return {**member, "env": ENV, "role": effective_role(member["role"])}


def require_role(*roles: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if member["role"] not in roles:
            raise HTTPException(status_code=403, detail="Not allowed")
        return member
    return check


admin_only = require_role("admin")


@api.get("/me")
async def me(member: dict = Depends(current_member)):
    return {"user_id": member["user_id"], "email": member.get("email", ""), "role": member["role"]}


@api.get("/users")
async def list_users(admin: dict = Depends(admin_only)):
    people = await db.users.find(IN_ENV, {"_id": 0}).to_list(1000)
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


class SettingsIn(BaseModel):
    clinic_name: str = Field(max_length=120)
    tagline_en: str = Field(max_length=200)
    tagline_kn: str = Field(max_length=200)
    about_en: str = Field(max_length=3000)
    about_kn: str = Field(max_length=3000)
    dentist_name: str = Field(max_length=120)
    dentist_experience: str = Field(max_length=10)
    dentist_bio_en: str = Field(max_length=3000)
    dentist_bio_kn: str = Field(max_length=3000)
    phone: str = Field(max_length=40)
    whatsapp: str = Field(max_length=40)
    email: str = Field(max_length=120)
    address: str = Field(max_length=400)
    map_query: str = Field(max_length=300)
    timings: List[Timing]


async def get_settings_doc() -> dict:
    doc = await db.settings.find_one({"key": "site"}, {"_id": 0, "key": 0})
    return {**DEFAULT_SETTINGS, **(doc or {})}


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
        img = Image.open(io.BytesIO(raw))
        img = img.convert("RGB")
    except Exception:
        raise HTTPException(400, "Unsupported image file")
    img.thumbnail((1600, 1600))
    out = io.BytesIO()
    img.save(out, "JPEG", quality=82, optimize=True)
    iid = new_id()
    await db.images.insert_one({"id": iid, "data": out.getvalue(), "content_type": "image/jpeg", "created_at": now_iso()})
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
    return await db.gallery.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/admin/gallery")
async def upload_gallery(file: UploadFile = File(...), caption: str = Form(""), _: dict = Depends(admin_only)):
    iid = await store_image(file)
    doc = {"id": new_id(), "image_id": iid, "caption": caption[:200], "created_at": now_iso()}
    await db.gallery.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.delete("/admin/gallery/{gid}")
async def delete_gallery(gid: str, _: dict = Depends(admin_only)):
    doc = await db.gallery.find_one_and_delete({"id": gid})
    if not doc:
        raise HTTPException(404, "Not found")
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


# ---------- Leads & Appointments ----------
MOBILE_RE = r"^\+?[0-9][0-9\s-]{8,15}$"
LeadStatus = Literal["new", "contacted", "converted", "closed"]
ApptStatus = Literal["pending", "confirmed", "cancelled", "completed"]


class AppointmentIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    mobile: str = Field(pattern=MOBILE_RE)
    email: Optional[str] = Field(default="", max_length=120)
    preferred_date: str = Field(min_length=1, max_length=20)
    preferred_time: str = Field(min_length=1, max_length=30)
    treatment: str = Field(min_length=1, max_length=120)
    notes: str = Field(default="", max_length=1000)


class ChatLeadIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    mobile: str = Field(pattern=MOBILE_RE)
    treatment: str = Field(min_length=1, max_length=120)
    preferred_date: str = Field(default="", max_length=20)
    preferred_time: str = Field(default="", max_length=30)
    request_type: Literal["callback", "appointment"]
    doctor_preference: str = Field(default="", max_length=120)
    session_id: str = Field(default="", max_length=64)


def _template_summary(d: dict, source: str, request_type: str) -> str:
    slot = " ".join(x for x in [d.get("preferred_date"), d.get("preferred_time")] if x) or "no preferred slot given"
    doc = d.get("doctor_preference") or "no doctor preference"
    return (f"{d['name']} ({d['mobile']}) requested a {request_type} via {source} for {d['treatment']}.\n"
            f"Preferred: {slot}; {doc}. Needs a call from the clinic team to confirm.")


async def make_summary(d: dict, source: str, request_type: str, session_id: str = "") -> str:
    fallback = _template_summary(d, source, request_type)
    msgs = await db.chat_messages.find({"session_id": session_id}, {"_id": 0}).sort("created_at", -1).to_list(10) if session_id else []
    if not msgs:
        return fallback
    transcript = "\n".join(f"{m['role']}: {m['text'][:400]}" for m in reversed(msgs))
    prompt = (f"Request details: {fallback}\nNotes: {d.get('notes', '')}\n\nRecent chat:\n{transcript}\n\n"
              "Write a concise 2-3 line summary in English for clinic staff: who, what treatment/speciality, "
              "callback or appointment, preferred date/time, doctor preference, and any key concern the visitor mentioned. "
              "Plain text, no diagnosis, no advice, no markdown.")
    try:
        llm = LlmChat(api_key=os.environ["EMERGENT_LLM_KEY"], session_id=f"sum-{new_id()}",
                      system_message="You summarise dental clinic enquiries for front-desk staff.").with_model(*CHAT_MODEL)
        text = await asyncio.wait_for(llm.send_message(UserMessage(text=prompt)), timeout=20)
        return (text or "").strip()[:600] or fallback
    except Exception as exc:
        logger.error("summary error: %s", exc)
        return fallback


async def _create_lead(data: dict, source: str, request_type: str, appointment_id: str = "") -> dict:
    lead = {"id": new_id(), "name": data["name"].strip(), "mobile": data["mobile"].strip(),
            "email": data.get("email") or "", "treatment": data["treatment"],
            "doctor_preference": data.get("doctor_preference", ""), "summary": data.get("summary", ""),
            "preferred_date": data.get("preferred_date", ""), "preferred_time": data.get("preferred_time", ""),
            "request_type": request_type, "source": source, "status": "new", "notes": data.get("notes", ""),
            "appointment_id": appointment_id, "created_at": now_iso()}
    await db.leads.insert_one(lead)
    lead.pop("_id", None)
    return lead


async def _create_appointment(data: dict, source: str) -> dict:
    appt = {"id": new_id(), "name": data["name"].strip(), "mobile": data["mobile"].strip(),
            "email": data.get("email") or "", "preferred_date": data.get("preferred_date", ""),
            "preferred_time": data.get("preferred_time", ""), "treatment": data["treatment"],
            "doctor_preference": data.get("doctor_preference", ""), "summary": data.get("summary", ""),
            "notes": data.get("notes", ""), "status": "pending", "source": source, "created_at": now_iso()}
    await db.appointments.insert_one(appt)
    appt.pop("_id", None)
    return appt


@api.post("/appointments", dependencies=[Depends(throttle(10))])
async def book_appointment(body: AppointmentIn):
    data = {**body.model_dump(), "summary": _template_summary(body.model_dump(), "website", "appointment")}
    appt = await _create_appointment(data, "website")
    await _create_lead(data, "website", "appointment", appt["id"])
    return {"ok": True, "id": appt["id"]}


@api.post("/chat/lead", dependencies=[Depends(throttle(10))])
async def chat_lead(body: ChatLeadIn):
    data = body.model_dump()
    data["summary"] = await make_summary(data, "chatbot (Meera)", body.request_type, body.session_id)
    appt_id = ""
    if body.request_type == "appointment":
        appt_id = (await _create_appointment(data, "chatbot"))["id"]
    lead = await _create_lead(data, "chatbot", body.request_type, appt_id)
    return {"ok": True, "id": lead["id"], "summary": data["summary"]}


@api.get("/admin/stats")
async def stats(_: dict = Depends(admin_only)):
    return {
        "total_enquiries": await db.leads.count_documents({}),
        "new_leads": await db.leads.count_documents({"status": "new"}),
        "appointments": await db.appointments.count_documents({}),
        "pending_appointments": await db.appointments.count_documents({"status": "pending"}),
        "recent_leads": await db.leads.find({}, {"_id": 0}).sort("created_at", -1).to_list(5),
        "upcoming": await db.appointments.find({"status": {"$in": ["pending", "confirmed"]}}, {"_id": 0})
        .sort("preferred_date", 1).to_list(5),
    }


@api.get("/admin/leads")
async def list_leads(status: Optional[str] = None, _: dict = Depends(admin_only)):
    q = {"status": status} if status else {}
    return await db.leads.find(q, {"_id": 0}).sort("created_at", -1).to_list(5000)


class LeadPatch(BaseModel):
    status: LeadStatus


@api.patch("/admin/leads/{lid}")
async def patch_lead(lid: str, body: LeadPatch, _: dict = Depends(admin_only)):
    doc = await db.leads.find_one_and_update({"id": lid}, {"$set": {"status": body.status, "updated_at": now_iso()}},
                                             projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if not doc:
        raise HTTPException(404, "Not found")
    return doc


@api.delete("/admin/leads/{lid}")
async def delete_lead(lid: str, _: dict = Depends(admin_only)):
    if (await db.leads.delete_one({"id": lid})).deleted_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


@api.get("/admin/appointments")
async def list_appointments(status: Optional[str] = None, _: dict = Depends(admin_only)):
    q = {"status": status} if status else {}
    return await db.appointments.find(q, {"_id": 0}).sort("created_at", -1).to_list(5000)


class AppointmentPatch(BaseModel):
    status: Optional[ApptStatus] = None
    preferred_date: Optional[str] = Field(default=None, max_length=20)
    preferred_time: Optional[str] = Field(default=None, max_length=30)


@api.patch("/admin/appointments/{aid}")
async def patch_appointment(aid: str, body: AppointmentPatch, _: dict = Depends(admin_only)):
    changes = {k: v for k, v in body.model_dump().items() if v is not None}
    if not changes:
        raise HTTPException(400, "Nothing to update")
    changes["updated_at"] = now_iso()
    doc = await db.appointments.find_one_and_update({"id": aid}, {"$set": changes},
                                                    projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if not doc:
        raise HTTPException(404, "Not found")
    lead_status = {"confirmed": "contacted", "completed": "converted", "cancelled": "closed"}.get(body.status)
    if lead_status:
        await db.leads.update_one({"appointment_id": aid}, {"$set": {"status": lead_status, "updated_at": now_iso()}})
    return doc


@api.delete("/admin/appointments/{aid}")
async def delete_appointment(aid: str, _: dict = Depends(admin_only)):
    if (await db.appointments.delete_one({"id": aid})).deleted_count == 0:
        raise HTTPException(404, "Not found")
    return {"ok": True}


def _csv(rows: list, fields: list, filename: str) -> Response:
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=fields, extrasaction="ignore")
    w.writeheader()
    for r in rows:
        w.writerow({k: r.get(k, "") for k in fields})
    return Response(content="\ufeff" + buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@api.get("/admin/export/leads")
async def export_leads(_: dict = Depends(admin_only)):
    rows = await db.leads.find({}, {"_id": 0}).sort("created_at", -1).to_list(10000)
    return _csv(rows, ["created_at", "name", "mobile", "email", "treatment", "doctor_preference", "request_type", "preferred_date",
                       "preferred_time", "source", "status", "summary", "notes"], "leads.csv")


@api.get("/admin/export/appointments")
async def export_appointments(_: dict = Depends(admin_only)):
    rows = await db.appointments.find({}, {"_id": 0}).sort("created_at", -1).to_list(10000)
    return _csv(rows, ["created_at", "name", "mobile", "email", "treatment", "doctor_preference", "preferred_date", "preferred_time",
                       "status", "source", "summary", "notes"], "appointments.csv")


# ---------- Chatbot ----------
CHAT_MODEL = ("anthropic", "claude-haiku-5-5")


class ChatIn(BaseModel):
    session_id: str = Field(min_length=8, max_length=64)
    message: str = Field(min_length=1, max_length=600)
    lang: Literal["en", "kn"] = "en"


async def build_system_prompt(lang: str) -> str:
    s = await get_settings_doc()
    services = await db.services.find({}, {"_id": 0}).sort("order", 1).to_list(100)
    svc = "\n".join(f"- {x['title_en']}: {x['desc_en']}" for x in services)
    timings = "\n".join(f"- {t['days']}: {t['hours']}" for t in s["timings"])
    language = "Kannada" if lang == "kn" else "English"
    return f"""You are Meera, the friendly virtual front-desk assistant for {s['clinic_name']}, a dental clinic in Kalaburagi, Karnataka, India. Introduce yourself as Meera when greeting.
Reply in {language} (if the visitor writes in another language, reply in theirs). Keep replies short: 1-4 sentences, plain text, no markdown headings.

APPROVED CLINIC INFORMATION (use only this; never invent facts, prices, qualifications, awards, offers or facilities):
Dentist: {s['dentist_name']}, {s['dentist_experience']} years of professional dental experience.
About: {s['about_en']}
Phone: {s['phone']} | WhatsApp: {s['whatsapp']} | Email: {s['email']}
Address: {s['address']}
Timings:
{timings}
Services:
{svc}

RULES:
- Welcome visitors warmly and ask which speciality/treatment they need (from the Services list) if they have not said so.
- Answer ONLY from the approved clinic information above. Never diagnose, interpret symptoms, prescribe, name medicines or home remedies, or give treatment advice. For any medical question say a doctor must be consulted, and offer to book a visit. For severe swelling, heavy bleeding, trauma or difficulty breathing, advise calling the clinic immediately or visiting the nearest emergency service.
- For anything outside the approved information (prices, insurance, doctor availability, specific slots, etc.), say the clinic team will call them back, and end with [SHOW_FORM].
- Never invent or promise doctor availability, and never confirm an appointment. Requests are only requests; the clinic team calls to confirm.
- Any value written inside [square brackets] is an unconfirmed placeholder: never state it as fact; say the clinic team will confirm that detail.
- When the visitor wants to book, asks for a callback, or shares intent to visit, end your reply with the exact token [SHOW_FORM] so the website shows a short form (name, phone, speciality, doctor preference, preferred date/time, callback or appointment). Do not collect phone numbers inside the chat text yourself."""


@api.post("/chat", dependencies=[Depends(throttle(40))])
async def chat(body: ChatIn):
    if await db.chat_messages.count_documents({"session_id": body.session_id}) >= 60:
        raise HTTPException(429, "Chat limit reached")
    history = await db.chat_messages.find({"session_id": body.session_id}, {"_id": 0}).sort("created_at", -1).to_list(12)
    history.reverse()
    system = await build_system_prompt(body.lang)
    if history:
        transcript = "\n".join(f"{m['role'].upper()}: {m['text']}" for m in history)
        system += f"\n\nCONVERSATION SO FAR:\n{transcript}"
    await db.chat_messages.insert_one({"session_id": body.session_id, "role": "visitor", "text": body.message,
                                       "created_at": now_iso()})
    llm = LlmChat(api_key=os.environ["EMERGENT_LLM_KEY"], session_id=body.session_id,
                  system_message=system).with_model(*CHAT_MODEL)

    async def gen():
        parts = []
        try:
            async for ev in llm.stream_message(UserMessage(text=body.message)):
                if isinstance(ev, TextDelta):
                    parts.append(ev.content)
                    yield f"data: {json.dumps({'delta': ev.content})}\n\n"
                elif isinstance(ev, StreamDone):
                    break
        except Exception as exc:
            logger.error("chat error: %s", exc)
            yield f"data: {json.dumps({'error': 'unavailable'})}\n\n"
        text = "".join(parts)
        if text:
            await db.chat_messages.insert_one({"session_id": body.session_id, "role": "assistant", "text": text,
                                               "created_at": now_iso()})
        yield "data: [DONE]\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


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
    for old, new in RETIRED_ROLES.items():
        await db.users.update_many({"role": old}, {"$set": {"role": new}})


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
