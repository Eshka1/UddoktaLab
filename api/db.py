"""MongoDB connection and collection indexes."""
import os
from datetime import datetime, timedelta, timezone
from threading import Lock

from bson import ObjectId
from pymongo import MongoClient
from werkzeug.exceptions import ServiceUnavailable

_db = None
_lock = Lock()
GUEST_LIFETIME = timedelta(days=30)


def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def get_db():
    global _db
    with _lock:
        if _db is not None:
            return _db
        uri = os.environ.get("MONGODB_URI")
        name = os.environ.get("MONGODB_DB", "uddoktalab")
        if uri:
            database = MongoClient(uri, serverSelectionTimeoutMS=5000)[name]
        elif os.environ.get("VERCEL"):
            raise ServiceUnavailable("Database is unavailable")
        else:
            from mongomock import MongoClient as LocalClient
            database = LocalClient()[name]
        database.users.create_index("phone", unique=True, sparse=True)
        for collection in ("users", "plans", "products", "content", "progress", "sales", "ai_usage"):
            database[collection].create_index("expires_at", expireAfterSeconds=0)
        for collection in ("plans", "progress"):
            database[collection].create_index("user_id", unique=True)
        for collection in ("products", "content", "sales"):
            database[collection].create_index([("user_id", 1), ("id", 1)], unique=True)
        database.ai_usage.create_index([("user_id", 1), ("date", 1)], unique=True)
        _db = database
        return _db


def guest_expiry(user_id):
    user = get_db().users.find_one({"_id": ObjectId(user_id)}, {"expires_at": 1})
    return {"expires_at": user["expires_at"]} if user and "expires_at" in user else {}
