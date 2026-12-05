"""Install a private copy of the team demo when a guest opens Grow."""
import json
from datetime import timedelta
from functools import lru_cache
from hashlib import sha256
from pathlib import Path

from bson import ObjectId

from db import GUEST_LIFETIME, get_db, now

PUBLIC = Path(__file__).resolve().parents[1] / "public"


@lru_cache(maxsize=2)
def read_demo(path):
    return json.loads((PUBLIC / path).read_text(encoding="utf-8"))


def demo_record_id(user_id, name):
    return ObjectId(sha256(f"{user_id}:{name}".encode()).digest()[:12])


def seed_guest(user_id):
    if not ObjectId.is_valid(user_id):
        return False
    database = get_db()
    user = database.users.find_one({"_id": ObjectId(user_id), "is_guest": True})
    if not user or user.get("demo_seeded_at"):
        return False

    expiry = user.get("expires_at") or user.get("created_at", now()) + GUEST_LIFETIME
    if expiry <= now():
        return False
    stamp = now()
    ownership = {"user_id": user_id, "expires_at": expiry}
    defaults = read_demo("data/demo-business.json")
    lang = "en" if user.get("language") == "en" else "bn"
    copy = defaults[lang]
    product = {**defaults["product"], **copy["product"]}
    product["_id"] = demo_record_id(user_id, product.pop("id"))
    product["cost_items"] = [
        {"label": label, "amount": item["amount"]}
        for item, label in zip(product["cost_items"], copy["cost_labels"])
    ]
    product_id = str(product["_id"])
    database.products.update_one(
        {"_id": product["_id"]},
        {"$setOnInsert": {**product, **ownership, "updated_at": stamp}},
        upsert=True,
    )
    plan = read_demo("plan/demo-plan.json")
    database.plans.update_one(
        {"user_id": user_id},
        {"$setOnInsert": {**plan, **ownership, "updated_at": stamp}},
        upsert=True,
    )
    database.plans.update_one(
        {"user_id": user_id},
        {"$set": {"expires_at": expiry}},
    )

    day = (stamp + timedelta(hours=6)).date()
    week = (day - timedelta(days=day.weekday())).isoformat()
    captions = [
        {"type": "caption", "id": f"demo-caption-{index}", "text": caption, "product_id": product_id}
        for index, caption in enumerate(copy["captions"])
    ]
    days = [{"type": kind, "done": False, "caption_id": "", "text": ""} for kind in defaults["post_mix"]]
    days[0].update(caption_id=captions[0]["id"], text=captions[0]["text"])
    example_content = [
        *captions,
        {"type": "marketing_plan", "id": "demo-guide", "steps": copy["guide"], "answers": defaults["guide_answers"]},
        {"type": "week_plan", "id": "week-" + week, "week": week, "days": days},
    ]
    for entry in example_content:
        key = {"_id": demo_record_id(user_id, entry["id"])}
        database.content.update_one(
            key, {"$setOnInsert": {**entry, **ownership, "language": lang, "created_at": stamp}}, upsert=True,
        )
    database.users.update_one({"_id": user["_id"]}, {"$set": {"demo_seeded_at": stamp, "expires_at": expiry}})
    return True
