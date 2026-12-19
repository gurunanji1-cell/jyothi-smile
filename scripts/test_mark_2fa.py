import json
import os
import time
import urllib.request

from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv("/app/backend/.env")
db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
uid = json.load(open("/tmp/tok.json"))["admin"]["user_id"]
end = time.time() + 150
while time.time() < end:
    req = urllib.request.Request(f"https://api.clerk.com/v1/sessions?user_id={uid}&status=active",
                                 headers={"Authorization": "Bearer " + os.environ["CLERK_SECRET_KEY"], "User-Agent": "emergent-test"})
    for s in json.load(urllib.request.urlopen(req)):
        db.admin_sessions.update_one({"sid": s["id"]}, {"$set": {"sid": s["id"], "user_id": uid, "verified": True, "last_active": time.time()}}, upsert=True)
    time.sleep(3)
