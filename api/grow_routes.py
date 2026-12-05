"""Dashboard, lessons, assistant and sales for the signed-in entrepreneur."""
import math
from datetime import date, timedelta

from flask import Blueprint, current_app, g, jsonify

from auth import require_auth
from db import get_db, guest_expiry, now
from plan_routes import CANVAS_KEYS
from grow_records import PUBLIC_FIELDS, amount, as_object, body_object, delete_record, list_records, record_id, save_record, words
from seed import seed_guest

bp = Blueprint("grow", __name__, url_prefix="/api")
LESSONS = ("profit", "pricing", "costs", "break-even", "photos", "facebook", "whatsapp", "bkash", "records", "feedback")


def today():
    return (now() + timedelta(hours=6)).date()


def week_start():
    day = today()
    return (day - timedelta(days=day.weekday())).isoformat()


def unit_cost(product):
    return round(sum(row["amount"] for row in product.get("cost_items", [])), 2)


def monthly_cost(plan, product=None):
    if product and product.get("fixed_costs") is not None:
        return product["fixed_costs"]
    return sum(row["amount"] for row in plan.get("costs", []) if row["type"] == "monthly")


def progress_records(user_id):
    progress = get_db().progress.find_one({"user_id": user_id}, PUBLIC_FIELDS) or {}
    quizzes = progress.get("quiz_scores", {})
    lessons = [{"id": "lesson-" + key, "kind": "lesson", "lesson": key, "score": score}
               for key, score in quizzes.items()]
    tips = [{"id": key, "kind": "tip", "text": text} for key, text in progress.get("saved_tips", {}).items()]
    return lessons + tips


def progress_change(user_id, action, item_id, data):
    records = get_db().progress
    selector = {"user_id": user_id}
    if action == "delete":
        if item_id.startswith("tip-"):
            records.update_one(selector, {"$unset": {f"saved_tips.{item_id}": ""}})
        return None
    data = as_object(data)
    kind = data.get("kind")
    on_insert = {"user_id": user_id, **guest_expiry(user_id)}
    if kind == "lesson":
        lesson = data.get("lesson")
        score = data.get("score")
        if lesson not in LESSONS or item_id != f"lesson-{lesson}" or type(score) is not int or not 0 <= score <= 3:
            raise ValueError("bad lesson or score")
        updates = {"$max": {f"quiz_scores.{lesson}": score}, "$setOnInsert": on_insert}
        if score >= 2:
            updates["$addToSet"] = {"lessons_done": lesson}
        records.update_one(selector, updates, upsert=True)
        return {"id": item_id, "kind": kind, "lesson": lesson, "score": score}
    if kind == "tip" and item_id.startswith("tip-"):
        text = words(data.get("text", ""), "tip", 1600, required=True)
        records.update_one(selector, {"$set": {f"saved_tips.{item_id}": text}, "$setOnInsert": on_insert}, upsert=True)
        return {"id": item_id, "kind": kind, "text": text}
    raise ValueError("bad progress entry")


def sales_change(user_id, action, item_id, data):
    if action == "delete":
        delete_record("sales", user_id, item_id)
        return None
    data = as_object(data)
    qty = data.get("qty")
    if type(qty) is not int or not 1 <= qty <= 100_000:
        raise ValueError("quantity must be a positive whole number")
    day = date.fromisoformat(words(data.get("date", ""), "date", 10, required=True))
    if day > today():
        raise ValueError("sale date cannot be in the future")
    if not data.get("product_id"):
        raise ValueError("choose a product")
    fields = {
        "product_id": record_id(data["product_id"]),
        "name": words(data.get("name", ""), "product", 100, required=True),
        "qty": qty, "date": day.isoformat(),
        "unit_price": amount(data.get("unit_price"), "unit price"),
        "unit_cost": amount(data.get("unit_cost"), "unit cost"),
    }
    return save_record("sales", user_id, item_id, fields)


def products_for(user_id):
    products = get_db().products.find({"user_id": user_id}, {"expires_at": 0, "user_id": 0}).sort("_id")
    for product in products:
        product["id"] = str(product.pop("_id"))
        yield product


@bp.post("/grow/demo")
@require_auth
def demo():
    return jsonify(seeded=seed_guest(g.user_id))


@bp.get("/lessons/progress")
@require_auth
def lessons_progress():
    return jsonify(items=progress_records(g.user_id))


@bp.post("/lessons/progress")
@require_auth
def save_progress():
    try:
        data = body_object()
        item_id = data.get("id") or ("lesson-" + str(data.get("lesson")) if data.get("kind") == "lesson" else "tip-" + record_id())
        return jsonify(progress_change(g.user_id, "put", record_id(item_id), data)), 201
    except ValueError as e:
        return jsonify(error=str(e)), 400


@bp.delete("/lessons/progress/<item_id>")
@require_auth
def remove_tip(item_id):
    if not item_id.startswith("tip-"):
        return jsonify(error="only saved tips can be removed"), 400
    try:
        progress_change(g.user_id, "delete", record_id(item_id), None)
    except ValueError as e:
        return jsonify(error=str(e)), 400
    return jsonify(ok=True)


@bp.get("/sales")
@require_auth
def sales():
    return jsonify(items=list_records("sales", g.user_id))


@bp.post("/sales")
@require_auth
def save_sale():
    try:
        data = body_object()
        return jsonify(sales_change(g.user_id, "put", record_id(data.get("id")), data)), 201
    except ValueError as e:
        return jsonify(error=str(e)), 400


@bp.delete("/sales/<item_id>")
@require_auth
def remove_sale(item_id):
    try:
        sales_change(g.user_id, "delete", record_id(item_id), None)
    except ValueError as e:
        return jsonify(error=str(e)), 400
    return jsonify(ok=True)


@bp.get("/dashboard")
@require_auth
def dashboard():
    user_id = g.user_id
    plan = get_db().plans.find_one({"user_id": user_id}, PUBLIC_FIELDS) or {}
    products = list(products_for(user_id))
    content = list_records("content", user_id)
    plan_done = (isinstance(plan.get("idea_score"), int) and bool(plan.get("costs")) and
                 all(plan.get("canvas", {}).get(key) for key in CANVAS_KEYS))
    price_done = any((product["price"] > 0 and unit_cost(product) > 0) for product in products)
    market_done = (any(entry["type"] == "marketing_plan" for entry in content) and
                   any(entry["type"] == "caption" for entry in content))
    steps = {"plan": plan_done, "price": price_done, "market": market_done}
    get_db().progress.update_one({"user_id": user_id}, {"$set": {"steps": steps},
                                 "$setOnInsert": {"user_id": user_id, **guest_expiry(user_id)}}, upsert=True)
    tips = []
    for product in products:
        if product["price"] > 0 and unit_cost(product) > 0:
            margin = (product["price"] - unit_cost(product)) / product["price"] * 100
            if margin < 20:
                tips.append({"key": "margin", "product": product["name"], "margin": round(margin, 1)})
    week = week_start()
    current_plan = next((entry for entry in content if entry["type"] == "week_plan" and entry["week"] == week), {})
    planned = [day for day in current_plan.get("days", []) if day["type"] != "rest"]
    posts = {"planned": len(planned), "done": sum(day["done"] for day in planned)}
    if not planned:
        tips.append({"key": "posts"})
    weekly = [sale for sale in list_records("sales", user_id) if week <= sale["date"] <= today().isoformat()]
    if weekly:
        tips.append({"key": "sales", "income": sum(sale["qty"] * sale["unit_price"] for sale in weekly)})
    lessons = progress_records(user_id)
    market_available = "content" in current_app.blueprints or any(rule.rule == "/api/content" for rule in current_app.url_map.iter_rules())
    return jsonify(steps=steps, next_step=next((key for key, done in steps.items()
                                               if not done and (key != "market" or market_available)), "learn"),
                   tips=tips, posts=posts, market_available=market_available, plan=plan, products=products, content=content,
                   lessons_done=[entry["lesson"] for entry in lessons if entry["kind"] == "lesson" and entry["score"] >= 2])


@bp.post("/assistant")
@require_auth
def assistant():
    body = body_object()
    question = words(body.get("question", ""), "question", 400, required=True)
    plan = get_db().plans.find_one({"user_id": g.user_id}, PUBLIC_FIELDS) or {}
    generate = current_app.extensions.get("grow_assistant")
    if generate is None:
        return jsonify(fallback=True), 503
    products = list(products_for(g.user_id))
    chosen = next((product for product in products if product["id"] == body.get("product_id")), None)
    if chosen:
        products = [chosen]
    context = []
    for product in products[:3]:
        cost = unit_cost(product)
        fixed = monthly_cost(plan, product)
        price = product.get("price", 0)
        contribution = round((price - cost) * 100)
        context.append({"product": product["name"], "unit_cost": cost, "selling_price": price, "monthly_costs": fixed,
                        "margin_percent": round((price - cost) / price * 100, 1) if price > 0 else None,
                        "break_even_units": math.ceil(round(fixed * 100) / contribution) if contribution > 0 else None})
    canvas = plan.get("canvas", {})
    fields = {"question": question, "products": context, "monthly_costs": monthly_cost(plan),
              "customers": canvas.get("customers", "")[:150], "channels": canvas.get("channels", "")[:150]}
    lang = "en" if body.get("language") == "en" else "bn"
    return jsonify(generate("assistant", fields, lang, g.user_id))
