"""Member 3 - saved marketing content.

GET  /api/content[?type=caption]   list the logged-in user's content
POST /api/content                  create, or update when the same id is sent again

Every record: {id, type, language, product_id, created_at} plus
  caption, listing : text
  week_plan        : week (YYYY-MM-DD), days[7] of {type, done, caption_id, text}
  marketing_plan   : steps[5], answers{}
"""
import re
from datetime import date, datetime, timezone
from uuid import uuid4

from flask import Blueprint, g, jsonify, request

from auth import require_auth
from db import get_db

bp = Blueprint("content", __name__, url_prefix="/api")

TYPES = ("caption", "listing", "week_plan", "marketing_plan")
DAY_TYPES = ("product", "review", "behind", "offer", "rest")
ID_RE = re.compile(r"[A-Za-z0-9_-]{1,64}")
HIDDEN = {"_id": 0, "user_id": 0, "expires_at": 0}


def _text(value, limit, field, required=True):
    if not isinstance(value, str) or len(value) > limit or (required and not value.strip()):
        raise ValueError(f"{field}: text up to {limit} characters")
    return value.strip()


def _id(value, field):
    if not isinstance(value, str) or not ID_RE.fullmatch(value):
        raise ValueError(f"{field}: invalid id")
    return value


def _day(day):
    if not isinstance(day, dict) or day.get("type") not in DAY_TYPES or not isinstance(day.get("done"), bool):
        raise ValueError("days: each needs a known type and done true or false")
    return {"type": day["type"], "done": day["done"],
            "caption_id": _text(day.get("caption_id", ""), 64, "caption_id", required=False),
            "text": _text(day.get("text", ""), 1200, "text", required=False)}


def clean(body):
    """Keep only the fields we allow. Raises ValueError."""
    kind = body.get("type")
    if kind not in TYPES:
        raise ValueError("type: unknown")
    if body.get("language") not in ("bn", "en"):
        raise ValueError("language: bn or en")
    out = {"type": kind, "language": body["language"],
           "product_id": _text(body.get("product_id", ""), 64, "product_id", required=False)}
    if kind in ("caption", "listing"):
        out["text"] = _text(body.get("text"), 1200, "text")
    elif kind == "week_plan":
        week = _text(body.get("week"), 10, "week")
        date.fromisoformat(week)  # raises ValueError for a bad date
        days = body.get("days")
        if not isinstance(days, list) or len(days) != 7:
            raise ValueError("days: list of 7")
        out.update(week=week, days=[_day(d) for d in days])
    else:
        steps, answers = body.get("steps"), body.get("answers")
        if not isinstance(steps, list) or len(steps) != 5:
            raise ValueError("steps: list of 5")
        if not isinstance(answers, dict) or len(answers) > 4:
            raise ValueError("answers: up to 4")
        out["steps"] = [_text(s, 400, "steps") for s in steps]
        out["answers"] = {_id(k, "answers"): _text(v, 100, "answers") for k, v in answers.items()}
    return out


@bp.get("/content")
@require_auth
def list_content():
    query = {"user_id": g.user_id}
    kind = request.args.get("type")
    if kind:
        query["type"] = kind
    return jsonify(list(get_db().content.find(query, HIDDEN).sort("created_at", -1)))


@bp.post("/content")
@require_auth
def save_content():
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return jsonify(error="send a JSON object"), 400
    try:
        item_id = _id(body["id"], "id") if "id" in body else uuid4().hex
        data = clean(body)
    except ValueError as e:
        return jsonify(error=str(e)), 400
    key = {"user_id": g.user_id, "id": item_id}  # user_id comes from the token, never from the request
    created = datetime.now(timezone.utc).isoformat()
    get_db().content.update_one(key, {"$set": data, "$setOnInsert": {"created_at": created}}, upsert=True)
    return jsonify(get_db().content.find_one(key, HIDDEN)), 201