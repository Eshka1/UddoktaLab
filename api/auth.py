"""Member 1 - register, login, guest, token check.

Other members protect their routes with:
    from auth import require_auth
    @bp.get("/something")
    @require_auth
    def handler(): ...  # g.user_id is the logged-in user's id (a string)
"""
import os
import re
from datetime import datetime, timedelta, timezone
from functools import wraps

from flask import Blueprint, g, jsonify, request
from bson import ObjectId
from itsdangerous import BadSignature, URLSafeTimedSerializer
from pymongo.errors import DuplicateKeyError
from werkzeug.exceptions import ServiceUnavailable
from werkzeug.security import check_password_hash, generate_password_hash

from db import GUEST_LIFETIME, get_db

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

TOKEN_MAX_AGE = 60 * 60 * 24 * 30          # 30 days
PHONE_RE = re.compile(r"01[3-9][0-9]{8}")    # Bangladesh mobile: 01XXXXXXXXX
PIN_RE = re.compile(r"[0-9]{4}")
BANGLA_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
MAX_FAILS, LOCK_MINUTES = 5, 15             # a 4-digit PIN is guessable without a lockout


def _now():
    # naive UTC, because pymongo returns naive datetimes
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _serializer():
    secret = os.environ.get("SECRET_KEY")
    if not secret:
        raise ServiceUnavailable("Session signing is unavailable")
    return URLSafeTimedSerializer(secret, salt="uddoktalab-auth")


def make_token(user_id):
    return _serializer().dumps({"uid": str(user_id)})


def require_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            return jsonify(error="login required"), 401
        try:
            data = _serializer().loads(header[7:], max_age=TOKEN_MAX_AGE)
        except BadSignature:  # also covers SignatureExpired
            return jsonify(error="session expired, please log in again"), 401
        if not ObjectId.is_valid(data.get("uid")) or not get_db().users.find_one(
            {"_id": ObjectId(data["uid"])}, {"_id": 1}
        ):
            return jsonify(error="session expired, please log in again"), 401
        g.user_id = data["uid"]
        return fn(*args, **kwargs)
    return wrapper


def _clean_phone(raw):
    phone = re.sub(r"[\s-]", "", str(raw or "").translate(BANGLA_DIGITS))
    if phone.startswith("+88"):
        phone = phone[3:]
    elif phone.startswith("88") and len(phone) == 13:
        phone = phone[2:]
    return phone


def _language(raw):
    return raw if raw in ("bn", "en") else "bn"


def _public(user):
    return {
        "id": str(user["_id"]),
        "name": user.get("name", ""),
        "language": user.get("language", "bn"),
        "is_guest": user.get("is_guest", False),
    }


def _session(user, status=200):
    return jsonify(token=make_token(user["_id"]), user=_public(user)), status


@bp.post("/register")
def register():
    _serializer()
    body = request.get_json(silent=True)
    body = body if isinstance(body, dict) else {}
    phone = _clean_phone(body.get("phone"))
    name = str(body.get("name") or "").strip()
    pin = str(body.get("pin") or "").translate(BANGLA_DIGITS)

    if not PHONE_RE.fullmatch(phone):
        return jsonify(error="invalid_phone"), 400
    if not 1 <= len(name) <= 60:
        return jsonify(error="invalid_name"), 400
    if not PIN_RE.fullmatch(pin):
        return jsonify(error="invalid_pin"), 400

    users = get_db().users
    if users.find_one({"phone": phone}):
        return jsonify(error="phone_taken"), 409

    user = {
        "phone": phone,
        "name": name,
        "pin_hash": generate_password_hash(pin),
        "language": _language(body.get("language")),
        "is_guest": False,
        "failed_logins": 0,
        "locked_until": None,
        "created_at": _now(),
    }
    try:
        user["_id"] = users.insert_one(user).inserted_id
    except DuplicateKeyError:
        return jsonify(error="phone_taken"), 409
    return _session(user, 201)


@bp.post("/login")
def login():
    body = request.get_json(silent=True)
    body = body if isinstance(body, dict) else {}
    phone = _clean_phone(body.get("phone"))
    pin = str(body.get("pin") or "").translate(BANGLA_DIGITS)
    users = get_db().users
    user = users.find_one({"phone": phone, "is_guest": False})

    if user and user.get("locked_until") and user["locked_until"] > _now():
        return jsonify(error="locked"), 429
    if not user or not check_password_hash(user["pin_hash"], pin):
        while user:
            if user.get("locked_until") and user["locked_until"] > _now():
                return jsonify(error="locked"), 429
            fails = user.get("failed_logins", 0) + 1
            lock = _now() + timedelta(minutes=LOCK_MINUTES) if fails >= MAX_FAILS else None
            updated = users.update_one({"_id": user["_id"], "failed_logins": user.get("failed_logins", 0), "locked_until": user.get("locked_until")},
                                       {"$set": {"failed_logins": 0 if lock else fails, "locked_until": lock}})
            if updated.matched_count:
                break
            user = users.find_one({"_id": user["_id"]})
        return jsonify(error="wrong_login"), 401  # same message for unknown phone and wrong PIN

    users.update_one({"_id": user["_id"]}, {"$set": {"failed_logins": 0, "locked_until": None}})
    return _session(user)


@bp.post("/guest")
def guest():
    from seed import seed_guest

    _serializer()
    body = request.get_json(silent=True)
    body = body if isinstance(body, dict) else {}
    created_at = _now()
    user = {"name": "", "language": _language(body.get("language")), "is_guest": True,
            "created_at": created_at, "expires_at": created_at + GUEST_LIFETIME}
    user["_id"] = get_db().users.insert_one(user).inserted_id
    try:
        seed_guest(str(user["_id"]), user["language"])
    except Exception:
        # A partial demo must not be returned as a usable session.
        database = get_db()
        database.users.delete_one({"_id": user["_id"]})
        for collection in ("plans", "products", "content"):
            database[collection].delete_many({"user_id": str(user["_id"])})
        raise
    return _session(user, 201)
