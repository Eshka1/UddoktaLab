"""STUB - owned by Member 4. Replace with their db.py when it is merged; keep the get_db() name.

Uses MongoDB Atlas when MONGODB_URI is set. Without it (local dev only) it falls back to an
in-memory mongomock database, so Member 1 can build and test before Atlas exists.
"""
import os

_db = None


def get_db():
    global _db
    if _db is None:
        uri = os.environ.get("MONGODB_URI")
        if uri:
            from pymongo import MongoClient
            _db = MongoClient(uri, serverSelectionTimeoutMS=5000)[os.environ.get("MONGODB_DB", "uddoktalab")]
        else:
            # shortcut: in-memory DB, data is lost on restart; set MONGODB_URI once Member 4's Atlas is ready
            import mongomock
            _db = mongomock.MongoClient()["uddoktalab"]
    return _db
