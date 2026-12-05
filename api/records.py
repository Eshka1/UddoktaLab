"""Validation and per-user storage shared by syncable collections."""
import re
from uuid import uuid4

from flask import request

from db import get_db, guest_expiry, now

PUBLIC_FIELDS = {"_id": 0, "user_id": 0, "expires_at": 0}
ID_PATTERN = re.compile(r"[A-Za-z0-9_-]{1,64}")


def body_object():
    return as_object(request.get_json(silent=True))


def as_object(data):
    if not isinstance(data, dict):
        raise ValueError("send a JSON object")
    return data


def words(value, name, limit, required=False):
    if not isinstance(value, str) or len(value.strip()) > limit or (required and not value.strip()):
        raise ValueError(f"{name}: expected text up to {limit} characters")
    return value.strip()


def amount(value, name, limit=10_000_000, minimum=0):
    if isinstance(value, bool) or not isinstance(value, (float, int)) or not minimum <= value <= limit:
        raise ValueError(f"{name}: expected a number from {minimum} to {limit}")
    return value


def items(value, name, limit):
    if not isinstance(value, list) or len(value) > limit:
        raise ValueError(f"{name}: expected a list of up to {limit} items")
    return value


def record_id(value=None):
    if value is None:
        return uuid4().hex
    if not isinstance(value, str) or not ID_PATTERN.fullmatch(value):
        raise ValueError("invalid record id")
    return value


def list_records(collection, user_id):
    return list(get_db()[collection].find({"user_id": user_id}, PUBLIC_FIELDS).sort("id"))


def save_record(collection, user_id, item_id, fields):
    record = {"id": item_id, **fields, "updated_at": now().isoformat() + "Z"}
    get_db()[collection].update_one(
        {"user_id": user_id, "id": item_id},
        {"$set": record, "$setOnInsert": {"user_id": user_id, "created_at": record["updated_at"], **guest_expiry(user_id)}},
        upsert=True,
    )
    return record


def delete_record(collection, user_id, item_id):
    get_db()[collection].delete_one({"user_id": user_id, "id": item_id})
