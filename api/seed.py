"""Seed independent copies of the Shathi demo for guest sessions."""
import json
from datetime import timedelta
from pathlib import Path

from ai import template_answer
from content_routes import content_change
from db import get_db, guest_expiry, now
from product_routes import product_change

PUBLIC = Path(__file__).resolve().parents[1] / "public"
POSTS = ("product", "review", "rest", "behind", "product", "offer", "rest")


def seed_guest(user_id, lang):
    defaults = json.loads((PUBLIC / "data/demo-business.json").read_text(encoding="utf-8"))
    plan_name = "demo-plan-bn.json" if lang == "bn" else "demo-plan.json"
    plan = json.loads((PUBLIC / "plan" / plan_name).read_text(encoding="utf-8"))
    get_db().plans.update_one(
        {"user_id": user_id},
        {"$setOnInsert": {**plan, "user_id": user_id, **guest_expiry(user_id), "updated_at": now()}},
        upsert=True,
    )
    copy = defaults[lang]
    product = {**defaults["product"], **copy["product"]}
    for item, label in zip(product["cost_items"], copy["cost_labels"]):
        item["label"] = label
    product_change(user_id, "put", product["id"], product)
    lines = template_answer("caption", {"product": product["name"], "price": product["price"], "goal": "eid",
                                       "points": []}, lang)["captions"]
    for index, text in enumerate(lines):
        content_change(user_id, "put", f"demo-caption-{index}",
                       {"type": "caption", "product_id": product["id"], "language": lang, "text": text})
    content_change(user_id, "put", "guide",
                   {"type": "marketing_plan", "language": lang, "answers": defaults["guide_answers"], "steps": copy["guide"]})
    today = (now() + timedelta(hours=6)).date()
    week = (today - timedelta(days=today.weekday())).isoformat()
    days = [{"type": kind, "done": False, "caption_id": "", "text": ""} for kind in POSTS]
    days[0].update(caption_id="demo-caption-0", text=lines[0])
    content_change(user_id, "put", "week-" + week, {"type": "week_plan", "language": lang, "week": week, "days": days})
