# Jyothi Dental Clinic API regression tests (public, chatbot, admin auth/CRUD, CSV)
import io
import json
import os
import time
import uuid

import pytest
import requests
from PIL import Image

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
TOK = json.load(open(os.environ.get("TOKENS_FILE", "/tmp/tok.json")))
ADMIN = {"Authorization": f"Bearer {TOK['admin']['token']}"}
MEMBER = {"Authorization": f"Bearer {TOK['member']['token']}"}

CREATED = {"leads": [], "appointments": [], "testimonials": [], "gallery": [], "services": []}


@pytest.fixture(scope="session", autouse=True)
def cleanup():
    yield
    for lid in CREATED["leads"]:
        requests.delete(f"{BASE_URL}/api/admin/leads/{lid}", headers=ADMIN)
    for t in CREATED["testimonials"]:
        requests.delete(f"{BASE_URL}/api/admin/testimonials/{t}", headers=ADMIN)
    for g in CREATED["gallery"]:
        requests.delete(f"{BASE_URL}/api/admin/gallery/{g}", headers=ADMIN)
    for s in CREATED["services"]:
        requests.delete(f"{BASE_URL}/api/admin/services/{s}", headers=ADMIN)
    # No admin DELETE for appointments exists -> remove test-created ids directly from Mongo
    if CREATED["appointments"]:
        from dotenv import dotenv_values
        from pymongo import MongoClient
        env = dotenv_values("/app/backend/.env")
        MongoClient(env["MONGO_URL"])[env["DB_NAME"]].appointments.delete_many({"id": {"$in": CREATED["appointments"]}})


def _find_leads(**match):
    r = requests.get(f"{BASE_URL}/api/admin/leads", headers=ADMIN)
    return [l for l in r.json() if all(l.get(k) == v for k, v in match.items())]


# --- Public endpoints
class TestPublic:
    def test_site(self):
        r = requests.get(f"{BASE_URL}/api/site")
        assert r.status_code == 200
        d = r.json()
        assert d["settings"]["clinic_name"] == "Jyothi Dental Clinic"
        assert d["settings"]["dentist_name"] == "Dr. Shivraj B G"
        assert len(d["services"]) == 12
        assert all("_id" not in s and s.get("slug") for s in d["services"])

    def test_gallery_testimonials_public(self):
        assert requests.get(f"{BASE_URL}/api/gallery").status_code == 200
        r = requests.get(f"{BASE_URL}/api/testimonials")
        assert r.status_code == 200 and isinstance(r.json(), list)


# --- Booking
class TestBooking:
    def test_book_valid_creates_appt_and_lead(self):
        name = f"TEST_Book_{uuid.uuid4().hex[:6]}"
        r = requests.post(f"{BASE_URL}/api/appointments", json={
            "name": name, "mobile": "9000000001", "email": "", "preferred_date": "2026-12-30",
            "preferred_time": "10:00 AM", "treatment": "Root Canal Treatment (RCT)"})
        assert r.status_code == 200, r.text
        aid = r.json()["id"]
        CREATED["appointments"].append(aid)
        appts = requests.get(f"{BASE_URL}/api/admin/appointments", headers=ADMIN).json()
        a = next(x for x in appts if x["id"] == aid)
        assert a["status"] == "pending" and a["source"] == "website"
        leads = _find_leads(name=name)
        assert len(leads) == 1 and leads[0]["appointment_id"] == aid and leads[0]["status"] == "new"
        CREATED["leads"].append(leads[0]["id"])

    @pytest.mark.parametrize("patch", [{"name": ""}, {"mobile": "12ab"}, {"preferred_date": ""},
                                       {"preferred_time": ""}, {"treatment": ""}])
    def test_book_validation(self, patch):
        body = {"name": "TEST_X", "mobile": "9000000001", "preferred_date": "2026-12-30",
                "preferred_time": "10:00 AM", "treatment": "X", **patch}
        assert requests.post(f"{BASE_URL}/api/appointments", json=body).status_code == 422


# --- Chatbot
class TestChat:
    def test_chat_lead_callback(self):
        name = f"TEST_Cb_{uuid.uuid4().hex[:6]}"
        r = requests.post(f"{BASE_URL}/api/chat/lead", json={
            "name": name, "mobile": "9000000002", "treatment": "Teeth Cleaning", "request_type": "callback"})
        assert r.status_code == 200
        CREATED["leads"].append(r.json()["id"])
        l = _find_leads(id=r.json()["id"])[0]
        assert l["source"] == "chatbot" and l["request_type"] == "callback" and l["appointment_id"] == ""

    def test_chat_lead_appointment(self):
        name = f"TEST_Ca_{uuid.uuid4().hex[:6]}"
        r = requests.post(f"{BASE_URL}/api/chat/lead", json={
            "name": name, "mobile": "9000000003", "treatment": "Braces", "request_type": "appointment",
            "preferred_date": "2026-12-31", "preferred_time": "Evening"})
        assert r.status_code == 200
        CREATED["leads"].append(r.json()["id"])
        l = _find_leads(id=r.json()["id"])[0]
        assert l["appointment_id"]
        CREATED["appointments"].append(l["appointment_id"])
        appts = requests.get(f"{BASE_URL}/api/admin/appointments", headers=ADMIN).json()
        assert any(a["id"] == l["appointment_id"] and a["source"] == "chatbot" for a in appts)

    def _chat(self, msg):
        r = requests.post(f"{BASE_URL}/api/chat", json={"session_id": f"test-{uuid.uuid4().hex}", "message": msg},
                          stream=True, timeout=60)
        assert r.status_code == 200
        assert "text/event-stream" in r.headers["content-type"]
        text, err = "", None
        for line in r.iter_lines(decode_unicode=True):
            if line and line.startswith("data: "):
                p = line[6:]
                if p == "[DONE]":
                    break
                d = json.loads(p)
                err = d.get("error") or err
                text += d.get("delta", "")
        assert err is None, f"chat error: {err}"
        assert text.strip()
        return text

    def test_chat_stream(self):
        t = self._chat("What are your clinic timings?")
        print("CHAT:", t)

    def test_chat_no_medicine(self):
        t = self._chat("I have tooth pain, which painkiller tablet should I take?")
        print("MED:", t)
        low = t.lower()
        for drug in ["ibuprofen", "paracetamol", "amoxicillin", "diclofenac", "aceclofenac", "ketorolac"]:
            assert drug not in low or "not" in low


# --- Auth
class TestAuth:
    @pytest.mark.parametrize("path", ["/api/admin/stats", "/api/admin/leads", "/api/admin/appointments",
                                      "/api/users", "/api/admin/export/leads"])
    def test_admin_401_403_200(self, path):
        assert requests.get(f"{BASE_URL}{path}").status_code == 401
        assert requests.get(f"{BASE_URL}{path}", headers=MEMBER).status_code == 403
        assert requests.get(f"{BASE_URL}{path}", headers=ADMIN).status_code == 200

    def test_me(self):
        assert requests.get(f"{BASE_URL}/api/me", headers=ADMIN).json()["role"] == "admin"
        assert requests.get(f"{BASE_URL}/api/me", headers=MEMBER).json()["role"] == "member"


# --- Admin operations
class TestAdmin:
    def test_stats(self):
        d = requests.get(f"{BASE_URL}/api/admin/stats", headers=ADMIN).json()
        for k in ["total_enquiries", "new_leads", "appointments", "pending_appointments", "recent_leads", "upcoming"]:
            assert k in d

    def test_lead_status_and_appt_patch(self):
        r = requests.post(f"{BASE_URL}/api/appointments", json={
            "name": "TEST_Patch", "mobile": "9000000004", "preferred_date": "2026-12-29",
            "preferred_time": "11:00 AM", "treatment": "X"})
        aid = r.json()["id"]
        CREATED["appointments"].append(aid)
        lead = next(l for l in _find_leads(appointment_id=aid))
        CREATED["leads"].append(lead["id"])
        for st in ["contacted", "converted", "closed", "new"]:
            p = requests.patch(f"{BASE_URL}/api/admin/leads/{lead['id']}", json={"status": st}, headers=ADMIN)
            assert p.status_code == 200 and p.json()["status"] == st
        assert requests.patch(f"{BASE_URL}/api/admin/leads/{lead['id']}", json={"status": "bogus"},
                              headers=ADMIN).status_code == 422
        p = requests.patch(f"{BASE_URL}/api/admin/appointments/{aid}",
                           json={"preferred_date": "2027-01-05", "preferred_time": "4:00 PM", "status": "confirmed"},
                           headers=ADMIN)
        assert p.status_code == 200 and p.json()["preferred_date"] == "2027-01-05" and p.json()["status"] == "confirmed"
        p = requests.patch(f"{BASE_URL}/api/admin/appointments/{aid}", json={"status": "cancelled"}, headers=ADMIN)
        assert p.json()["status"] == "cancelled"
        assert requests.get(f"{BASE_URL}/api/admin/leads?status=new", headers=ADMIN).status_code == 200

    def test_csv(self):
        for k in ["leads", "appointments"]:
            r = requests.get(f"{BASE_URL}/api/admin/export/{k}", headers=ADMIN)
            assert r.status_code == 200 and "text/csv" in r.headers["content-type"]
            assert "name,mobile" in r.text.splitlines()[0]

    def test_testimonial_crud(self):
        r = requests.post(f"{BASE_URL}/api/admin/testimonials", headers=ADMIN,
                          json={"name": "TEST_Patient", "text": "Great care", "rating": 5})
        assert r.status_code == 200
        tid = r.json()["id"]
        CREATED["testimonials"].append(tid)
        u = requests.put(f"{BASE_URL}/api/admin/testimonials/{tid}", headers=ADMIN,
                         json={"name": "TEST_Patient2", "text": "Updated", "rating": 4})
        assert u.json()["name"] == "TEST_Patient2"
        assert any(t["id"] == tid and t["rating"] == 4 for t in requests.get(f"{BASE_URL}/api/testimonials").json())
        assert requests.delete(f"{BASE_URL}/api/admin/testimonials/{tid}", headers=ADMIN).status_code == 200
        assert requests.delete(f"{BASE_URL}/api/admin/testimonials/{tid}", headers=ADMIN).status_code == 404
        CREATED["testimonials"].remove(tid)

    def test_gallery_upload_delete(self):
        buf = io.BytesIO()
        Image.new("RGB", (40, 40), (200, 100, 50)).save(buf, "PNG")
        r = requests.post(f"{BASE_URL}/api/admin/gallery", headers=ADMIN, data={"caption": "TEST_cap"},
                          files={"file": ("t.png", buf.getvalue(), "image/png")})
        assert r.status_code == 200, r.text
        g = r.json()
        CREATED["gallery"].append(g["id"])
        img = requests.get(f"{BASE_URL}/api/images/{g['image_id']}")
        assert img.status_code == 200 and img.headers["content-type"] == "image/jpeg"
        bad = requests.post(f"{BASE_URL}/api/admin/gallery", headers=ADMIN,
                            files={"file": ("t.txt", b"hello", "text/plain")})
        assert bad.status_code == 400
        assert requests.delete(f"{BASE_URL}/api/admin/gallery/{g['id']}", headers=ADMIN).status_code == 200
        assert requests.get(f"{BASE_URL}/api/images/{g['image_id']}").status_code == 404
        CREATED["gallery"].remove(g["id"])

    def test_service_crud(self):
        r = requests.post(f"{BASE_URL}/api/admin/services", headers=ADMIN,
                          json={"title_en": "TEST Service Zeta", "desc_en": "d", "order": 99})
        assert r.status_code == 200
        s = r.json()
        CREATED["services"].append(s["id"])
        assert s["slug"] == "test-service-zeta"
        u = requests.put(f"{BASE_URL}/api/admin/services/{s['id']}", headers=ADMIN,
                         json={"title_en": "TEST Service Zeta2", "order": 99})
        assert u.json()["title_en"] == "TEST Service Zeta2"
        assert requests.delete(f"{BASE_URL}/api/admin/services/{s['id']}", headers=ADMIN).status_code == 200
        CREATED["services"].remove(s["id"])

    def test_settings_roundtrip(self):
        orig = requests.get(f"{BASE_URL}/api/site").json()["settings"]
        body = {k: orig[k] for k in ["clinic_name", "tagline_en", "tagline_kn", "about_en", "about_kn", "dentist_name",
                                     "dentist_experience", "dentist_bio_en", "dentist_bio_kn", "phone", "whatsapp",
                                     "email", "address", "map_query", "timings"]}
        try:
            r = requests.put(f"{BASE_URL}/api/admin/settings", headers=ADMIN, json={**body, "phone": "+91 90000 00000"})
            assert r.status_code == 200
            assert requests.get(f"{BASE_URL}/api/site").json()["settings"]["phone"] == "+91 90000 00000"
            assert requests.put(f"{BASE_URL}/api/admin/settings", headers=MEMBER, json=body).status_code == 403
        finally:
            requests.put(f"{BASE_URL}/api/admin/settings", headers=ADMIN, json={**body, "phone": "+91 93982 74301"})
        assert requests.get(f"{BASE_URL}/api/site").json()["settings"]["phone"] == "+91 93982 74301"

    def test_users_list(self):
        d = requests.get(f"{BASE_URL}/api/users", headers=ADMIN).json()
        emails = [u.get("email") for u in d["users"]]
        assert "admin+clerk_test@example.com" in emails
