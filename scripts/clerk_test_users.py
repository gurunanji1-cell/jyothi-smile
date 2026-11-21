import json
import os
import sys
import urllib.request

from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv("/app/backend/.env")
SK = os.environ["CLERK_SECRET_KEY"]


def bapi(method, path, body=None):
    req = urllib.request.Request("https://api.clerk.com/v1" + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + SK, "Content-Type": "application/json",
                                          "User-Agent": "emergent-test"})
    return json.load(urllib.request.urlopen(req))


db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
out = {}
for email, role in [("admin+clerk_test@example.com", "admin"), ("member+clerk_test@example.com", "member")]:
    found = bapi("GET", f"/users?email_address={urllib.parse.quote(email)}")
    user = found[0] if found else bapi("POST", "/users", {"email_address": [email], "password": "Test-pass-12345!",
                                                          "skip_password_checks": True})
    db.users.update_one({"user_id": user["id"]}, {"$set": {"role": role, "env": "preview", "email": email}}, upsert=True)
    out[role] = {"email": email, "user_id": user["id"]}
    if "--tokens" in sys.argv:
        session = bapi("POST", "/sessions", {"user_id": user["id"]})
        out[role]["token"] = bapi("POST", f"/sessions/{session['id']}/tokens", {"expires_in_seconds": 3600})["jwt"]
        out[role]["ticket"] = bapi("POST", "/sign_in_tokens", {"user_id": user["id"], "expires_in_seconds": 3600})["token"]
print(json.dumps(out, indent=1))
