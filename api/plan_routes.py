"""Member 1 - GET /api/plan and PUT /api/plan.

One document per user in the `plans` collection. PUT takes any subset of the top-level
fields below and replaces those fields whole (the browser always sends a full section).
"""
from datetime import datetime, timezone
from numbers import Real

from flask import Blueprint, g, jsonify, request
from pymongo import ReturnDocument

from auth import require_auth
from db import get_db, guest_expiry

bp = Blueprint("plan", __name__, url_prefix="/api")

CANVAS_KEYS = ("problem", "customers", "solution", "different", "channels",
               "costs", "income", "numbers", "advantage")
ANSWERS = ("yes", "unsure", "no")
QUESTION_IDS = tuple(f"q{i}" for i in range(1, 9))
TEXT_MAX = 600


def _text(value, limit, field):
    if value is None:
        return ""
    if not isinstance(value, str) or len(value) > limit:
        raise ValueError(f"{field}: text up to {limit} characters")
    return value.strip()


def _number(value, field, allow_none=False):
    if value is None and allow_none:
        return None
    if isinstance(value, bool) or not isinstance(value, Real) or not 0 <= value <= 10_000_000:
        raise ValueError(f"{field}: number from 0 to 10,000,000")
    return value


def _dict(value, field):
    if not isinstance(value, dict):
        raise ValueError(f"{field}: must be an object")
    return value


def _list(value, limit, field):
    if not isinstance(value, list) or len(value) > limit:
        raise ValueError(f"{field}: list of at most {limit}")
    return value


def _boxes(value, field):
    value = _dict(value, field)
    if set(value) - set(CANVAS_KEYS):
        raise ValueError(f"{field}: unknown box")
    return {k: _text(v, TEXT_MAX, f"{field}.{k}") for k, v in value.items()}


def clean_plan(body):
    """Whitelist and validate the fields a client may save. Raises ValueError."""
    out = {}
    if "idea_score" in body:
        s = body["idea_score"]
        if isinstance(s, bool) or not isinstance(s, int) or not 0 <= s <= 100:
            raise ValueError("idea_score: whole number 0 to 100")
        out["idea_score"] = s
    if "idea_answers" in body:
        a = _dict(body["idea_answers"], "idea_answers")
        if set(a) - set(QUESTION_IDS) or any(v not in ANSWERS for v in a.values()):
            raise ValueError("idea_answers: q1..q8 with yes, unsure or no")
        out["idea_answers"] = a
    if "canvas" in body:
        out["canvas"] = _boxes(body["canvas"], "canvas")
    if "polished" in body:
        out["polished"] = _boxes(body["polished"], "polished")
    if "market" in body:
        m = _dict(body["market"], "market")
        c = _dict(m.get("customers") or {}, "market.customers")
        where = _list(c.get("where") or [], 8, "market.customers.where")
        comps = []
        for i, comp in enumerate(_list(m.get("competitors") or [], 3, "market.competitors")):
            comp = _dict(comp, f"competitor {i + 1}")
            quality = comp.get("quality") or "same"
            if quality not in ("low", "same", "high"):
                raise ValueError("competitor quality: low, same or high")
            comps.append({
                "name": _text(comp.get("name"), 60, "competitor name"),
                "price": _number(comp.get("price"), "competitor price", allow_none=True),
                "quality": quality,
                "good": _text(comp.get("good"), 200, "competitor strength"),
            })
        out["market"] = {
            "customers": {
                "age": _text(c.get("age"), 40, "age"),
                "place": _text(c.get("place"), 120, "place"),
                "where": [_text(w, 40, "where") for w in where],
            },
            "competitors": comps,
        }
    if "costs" in body:
        costs = []
        for i, item in enumerate(_list(body["costs"], 50, "costs")):
            item = _dict(item, f"cost {i + 1}")
            name = _text(item.get("name"), 60, "cost name")
            if not name:
                raise ValueError("cost name is required")
            if item.get("type") not in ("one_time", "monthly"):
                raise ValueError("cost type: one_time or monthly")
            costs.append({"name": name, "amount": _number(item.get("amount"), "cost amount"),
                          "type": item["type"]})
        out["costs"] = costs
    return out


def _out(doc):
    doc = doc or {"user_id": g.user_id}
    if isinstance(doc.get("updated_at"), datetime):
        doc["updated_at"] = doc["updated_at"].isoformat() + "Z"
    return jsonify(doc)


@bp.get("/plan")
@require_auth
def get_plan():
    return _out(get_db().plans.find_one({"user_id": g.user_id}, {"_id": 0, "expires_at": 0}))


@bp.put("/plan")
@require_auth
def put_plan():
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return jsonify(error="send a JSON object"), 400
    try:
        update = clean_plan(body)
    except ValueError as e:
        return jsonify(error=str(e)), 400
    if not update:
        return jsonify(error="nothing to save"), 400
    update["updated_at"] = datetime.now(timezone.utc).replace(tzinfo=None)
    doc = get_db().plans.find_one_and_update(
        {"user_id": g.user_id},
        {"$set": update, "$setOnInsert": {"user_id": g.user_id, **guest_expiry(g.user_id)}},
        upsert=True, projection={"_id": 0, "expires_at": 0}, return_document=ReturnDocument.AFTER,
    )
    return _out(doc)
