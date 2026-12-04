"""User-owned captions, listings, marketing guides and weekly plans."""
from datetime import date

from flask import Blueprint, g, jsonify

from auth import require_auth
from product_routes import SYNC_HANDLERS
from records import as_object, body_object, delete_record, items, list_records, record_id, save_record, words

bp = Blueprint("content", __name__, url_prefix="/api")
POST_TYPES = ("product", "review", "behind", "offer", "rest")


def clean_content(data):
    data = as_object(data)
    kind = data.get("type")
    if kind not in ("caption", "listing", "week_plan", "marketing_plan"):
        raise ValueError("invalid content type")
    result = {"type": kind, "language": "en" if data.get("language") == "en" else "bn"}
    if data.get("product_id"):
        result["product_id"] = record_id(data["product_id"])
    if kind in ("caption", "listing"):
        result["text"] = words(data.get("text", ""), "text", 1600, required=True)
    elif kind == "marketing_plan":
        result["steps"] = [words(text, "step", 400, required=True) for text in items(data.get("steps"), "steps", 5)]
        answers = as_object(data.get("answers", {}))
        result["answers"] = {key: words(answers.get(key, ""), key, 120)
                             for key in ("budget", "buyers", "product", "channel")}
    else:
        week = date.fromisoformat(words(data.get("week", ""), "week", 10, required=True))
        if week.weekday() != 0:
            raise ValueError("week must begin on Monday")
        result["week"] = week.isoformat()
        days = items(data.get("days"), "days", 7)
        if len(days) != 7:
            raise ValueError("include all seven days")
        result["days"] = []
        for raw in days:
            day = as_object(raw)
            if day.get("type") not in POST_TYPES:
                raise ValueError("invalid post type")
            result["days"].append({"type": day["type"], "done": day.get("done") is True,
                                   "caption_id": record_id(day["caption_id"]) if day.get("caption_id") else "",
                                   "text": words(day.get("text", ""), "text", 1600)})
    return result


def content_change(user_id, action, item_id, data):
    if action == "delete":
        delete_record("content", user_id, item_id)
        return None
    return save_record("content", user_id, item_id, clean_content(data))


SYNC_HANDLERS["content"] = content_change


@bp.get("/content")
@require_auth
def all_content():
    return jsonify(items=list_records("content", g.user_id))


@bp.post("/content")
@require_auth
def create_content():
    data = body_object()
    return jsonify(content_change(g.user_id, "put", record_id(data.get("id")), data)), 201
