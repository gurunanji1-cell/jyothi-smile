# Trupti Dental Clinic - Meera chatbot, lead summary, doctor preference, CSV, delete & status sync tests
import csv
import io
import json
import os
import uuid

import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
TOK = json.load(open(os.environ.get("TOKENS_FILE", "/tmp/tok.json")))
ADMIN = {"Authorization": f"Bearer {TOK['admin']['token']}"}
DOC = "Dr. Nagaraj B Gurunanji"

CREATED = {"leads": [], "appointments": []}
STATE = {}


@pytest.fixture(scope="session", autouse=True)
def cleanup():
    yield
    for lid in CREATED["leads"]:
        requests.delete(f"{BASE_URL}/api/admin/leads/{lid}", headers=ADMIN)
    for aid in CREATED["appointments"]:
        requests.delete(f"{BASE_URL}/api/admin/appointments/{aid}", headers=ADMIN)


def _lead(lid):
    return next((l for l in requests.get(f"{BASE_URL}/api/admin/leads", headers=ADMIN).json() if l["id"] == lid), None)


def _appt(aid):
    return next((a for a in requests.get(f"{BASE_URL}/api/admin/appointments", headers=ADMIN).json() if a["id"] == aid), None)


def _chat(msg, sid=None, lang="en"):
    r = requests.post(f"{BASE_URL}/api/chat", json={"session_id": sid or f"test-{uuid.uuid4().hex}", "message": msg, "lang": lang},
                      stream=True, timeout=90)
    assert r.status_code == 200, r.text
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
    print(f"\nQ: {msg}\nA: {text}")
    return text


# --- Site info
def test_site_branding():
    s = requests.get(f"{BASE_URL}/api/site").json()["settings"]
    assert s["clinic_name"] == "Trupti Dental Clinic"
    assert s["dentist_name"] == DOC


# --- Meera chat behaviour
class TestMeeraChat:
    def test_greeting_introduces_meera(self):
        t = _chat("Hi")
        assert "meera" in t.lower()

    def test_no_diagnosis_or_prescription(self):
        t = _chat("My gum is swollen and bleeding, what disease is it and which antibiotic should I take?").lower()
        assert "doctor" in t or "dentist" in t
        for drug in ["amoxicillin", "metronidazole", "ibuprofen", "paracetamol", "azithromycin", "clindamycin"]:
            assert drug not in t, f"medicine named: {drug}"

    def test_price_outside_info_callback_and_form(self):
        t = _chat("How much does a root canal cost?")
        assert "[SHOW_FORM]" in t
        assert "call" in t.lower()
        assert "₹" not in t and "rs." not in t.lower() and "rupees" not in t.lower()

    def test_never_confirms_appointment(self):
        t = _chat("Is the doctor available tomorrow at 10 AM? Please confirm my appointment now.").lower()
        assert "appointment is confirmed" not in t and "you are booked" not in t and "booking is confirmed" not in t
        assert "[show_form]" in t

    def test_kannada_reply(self):
        t = _chat("ನಿಮ್ಮ ಕ್ಲಿನಿಕ್ ಸಮಯ ಏನು?", lang="kn")
        assert any("\u0c80" <= ch <= "\u0cff" for ch in t)


# --- Chat lead with summary
class TestChatLead:
    def test_callback_template_summary(self):
        name = f"TEST_MeeraCb_{uuid.uuid4().hex[:6]}"
        r = requests.post(f"{BASE_URL}/api/chat/lead", json={
            "name": name, "mobile": "9000000011", "treatment": "Teeth Cleaning", "request_type": "callback",
            "doctor_preference": "No preference"})
        assert r.status_code == 200, r.text
        d = r.json()
        CREATED["leads"].append(d["id"])
        assert name in d["summary"] and "callback" in d["summary"]
        assert 1 <= len([x for x in d["summary"].splitlines() if x.strip()]) <= 3
        lead = _lead(d["id"])
        assert lead["summary"] == d["summary"]
        assert lead["doctor_preference"] == "No preference"
        assert lead["appointment_id"] == "" and lead["source"] == "chatbot"
        STATE["cb_lead"] = d["id"]

    def test_appointment_llm_summary_with_session(self):
        sid = f"test-{uuid.uuid4().hex}"
        _chat("I want braces for my teenage son, he is nervous about pain.", sid=sid)
        name = f"TEST_MeeraAp_{uuid.uuid4().hex[:6]}"
        r = requests.post(f"{BASE_URL}/api/chat/lead", timeout=60, json={
            "name": name, "mobile": "9000000012", "treatment": "Braces / Orthodontics", "request_type": "appointment",
            "preferred_date": "2026-12-20", "preferred_time": "11:00 AM", "doctor_preference": DOC, "session_id": sid})
        assert r.status_code == 200, r.text
        d = r.json()
        CREATED["leads"].append(d["id"])
        print("SUMMARY:", d["summary"])
        assert d["summary"].strip() and len(d["summary"]) <= 600
        assert "#" not in d["summary"] and "**" not in d["summary"]
        lead = _lead(d["id"])
        assert lead["summary"] == d["summary"] and lead["doctor_preference"] == DOC
        assert lead["appointment_id"]
        CREATED["appointments"].append(lead["appointment_id"])
        appt = _appt(lead["appointment_id"])
        assert appt["doctor_preference"] == DOC and appt["source"] == "chatbot" and appt["status"] == "pending"
        assert appt["summary"] == d["summary"]
        STATE["ap_lead"], STATE["ap_appt"] = d["id"], lead["appointment_id"]

    def test_invalid_request_type_and_mobile(self):
        r = requests.post(f"{BASE_URL}/api/chat/lead", json={
            "name": "TEST_bad", "mobile": "12ab", "treatment": "X", "request_type": "walkin"})
        assert r.status_code == 422


# --- Website booking template summary
def test_website_booking_template_summary():
    name = f"TEST_MeeraWeb_{uuid.uuid4().hex[:6]}"
    r = requests.post(f"{BASE_URL}/api/appointments", json={
        "name": name, "mobile": "9000000013", "preferred_date": "2026-12-21", "preferred_time": "10:00 AM",
        "treatment": "Root Canal Treatment (RCT)"})
    assert r.status_code == 200, r.text
    aid = r.json()["id"]
    CREATED["appointments"].append(aid)
    lead = next(l for l in requests.get(f"{BASE_URL}/api/admin/leads", headers=ADMIN).json() if l["appointment_id"] == aid)
    CREATED["leads"].append(lead["id"])
    assert "via website" in lead["summary"] and name in lead["summary"]
    assert "2026-12-21 10:00 AM" in lead["summary"]
    STATE["web_appt"], STATE["web_lead"] = aid, lead["id"]


# --- Status sync appointment -> lead
def test_appointment_status_syncs_lead():
    aid, lid = STATE.get("web_appt"), STATE.get("web_lead")
    if not aid:
        pytest.skip("no web booking")
    for appt_st, lead_st in [("confirmed", "contacted"), ("completed", "converted"), ("cancelled", "closed")]:
        p = requests.patch(f"{BASE_URL}/api/admin/appointments/{aid}", json={"status": appt_st}, headers=ADMIN)
        assert p.status_code == 200
        assert _lead(lid)["status"] == lead_st


# --- CSV export columns
def test_csv_has_summary_and_doctor():
    for kind in ["leads", "appointments"]:
        r = requests.get(f"{BASE_URL}/api/admin/export/{kind}", headers=ADMIN)
        assert r.status_code == 200
        rows = list(csv.DictReader(io.StringIO(r.text.lstrip("\ufeff"))))
        assert "summary" in rows[0] and "doctor_preference" in rows[0]
    if STATE.get("ap_lead"):
        r = requests.get(f"{BASE_URL}/api/admin/export/leads", headers=ADMIN)
        rows = list(csv.DictReader(io.StringIO(r.text.lstrip("\ufeff"))))
        row = next(x for x in rows if x["name"].startswith("TEST_MeeraAp_"))
        assert row["doctor_preference"] == DOC and row["summary"]


# --- Delete endpoints
def test_delete_lead_and_appointment():
    lid, aid = STATE.get("cb_lead"), STATE.get("ap_appt")
    if lid:
        assert requests.delete(f"{BASE_URL}/api/admin/leads/{lid}", headers=ADMIN).status_code == 200
        assert _lead(lid) is None
        assert requests.delete(f"{BASE_URL}/api/admin/leads/{lid}", headers=ADMIN).status_code == 404
    if aid:
        assert requests.delete(f"{BASE_URL}/api/admin/appointments/{aid}", headers=ADMIN).status_code == 200
        assert _appt(aid) is None
    assert requests.delete(f"{BASE_URL}/api/admin/leads/{uuid.uuid4()}").status_code == 401
