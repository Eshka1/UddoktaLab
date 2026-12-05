"""Database access plus the helpers Grow's routes expect (now, GUEST_LIFETIME, guest_expiry).

Uses MongoDB Atlas when MONGODB_URI is set. Without it (local dev, or a host without the
env vars) it falls back to an in-memory mongomock database, so everything works before
Atlas exists — data is then lost on restart.
"""
import os
from datetime import datetime, timedelta, timezone

from bson import ObjectId

GUEST_LIFETIME = timedelta(days=30)   # seeded guest records expire after 30 days
_db = None


def now():
    # naive UTC, because pymongo returns naive datetimes
    return datetime.now(timezone.utc).replace(tzinfo=None)


def get_db():
    global _db
    if _db is None:
        uri = os.environ.get("MONGODB_URI")
        if uri:
            from pymongo import MongoClient
            _db = MongoClient(uri, serverSelectionTimeoutMS=5000)[os.environ.get("MONGODB_DB", "uddoktalab")]
        else:
            # shortcut: in-memory DB, data is lost on restart; set MONGODB_URI once Atlas is ready
            import mongomock
            _db = mongomock.MongoClient()["uddoktalab"]
    return _db


def guest_expiry(user_id):
    """`expires_at` to stamp on records a guest owns; {} for signed-in users."""
    try:
        oid = ObjectId(user_id)
    except Exception:
        return {}
    user = get_db().users.find_one({"_id": oid}, {"is_guest": 1, "expires_at": 1, "created_at": 1})
    if not user or not user.get("is_guest"):
        return {}
    expiry = user.get("expires_at") or (user.get("created_at") or now()) + GUEST_LIFETIME
    return {"expires_at": expiry}
