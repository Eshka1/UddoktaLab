"""Member 3 - shared AI gateway: POST /api/ai.

Phase 6: checks the request and answers with ready-made templates. No AI provider is called yet.

caption  {task, language, product, price, goal}      -> {captions: [3 texts], source, fallback}
listing  {task, language, product, price, details[]} -> {text, source, fallback}
polish   {task, language, fields: {box: text}}       -> {source, fallback}   (no template can rewrite a plan)
"""
from numbers import Real

from flask import Blueprint, jsonify, request

from auth import require_auth
from plan_routes import CANVAS_KEYS, TEXT_MAX

bp = Blueprint("ai", __name__, url_prefix="/api")

LANGUAGES = ("bn", "en")
GOALS = ("new", "offer", "eid", "boishakh", "general")

OPENING = {
    "bn": {"new": "নতুন এসেছে!", "offer": "বিশেষ অফার!", "eid": "ঈদ মোবারক!",
           "boishakh": "শুভ নববর্ষ!", "general": "আমাদের পণ্য দেখুন!"},
    "en": {"new": "Just arrived!", "offer": "Special offer!", "eid": "Eid Mubarak!",
           "boishakh": "Shubho Noboborsho!", "general": "Take a look!"},
}
CAPTIONS = {
    "bn": ("{opening} {product}, দাম ৳{price}। অর্ডার করতে মেসেজ করুন। #স্থানীয়পণ্য",
           "{opening} আজই নিন {product}, মাত্র ৳{price}। #স্থানীয়ব্যবসা",
           "{opening} {product} পাচ্ছেন ৳{price} দামে। বন্ধুদের জানান! #অর্ডারকরুন"),
    "en": ("{opening} {product} for ৳{price}. Message us to order. #SupportLocal",
           "{opening} Get {product} today, just ৳{price}. #LocalBusiness",
           "{opening} {product} is available at ৳{price}. Tell your friends! #OrderNow"),
}
LISTING = {
    "bn": "{product} বিক্রির জন্য পাওয়া যাচ্ছে। দাম ৳{price}। বিশেষ দিক: {details}। অর্ডার করতে মেসেজ করুন।",
    "en": "{product} is available for sale at ৳{price}. Special points: {details}. Message us to order.",
}


def _text(value, limit, field):
    if not isinstance(value, str) or not value.strip() or len(value) > limit:
        raise ValueError(f"{field}: text from 1 to {limit} characters")
    return value.strip()


def _price(value):
    if isinstance(value, bool) or not isinstance(value, Real) or not 0 < value <= 10_000_000:
        raise ValueError("price: number above 0, up to 10,000,000")
    return f"{value:g}" if value < 1_000_000 else f"{value:.0f}"


def _product(body):
    return {"product": _text(body.get("product"), 80, "product"), "price": _price(body.get("price"))}


def caption(body, language):
    goal = body.get("goal", "general")
    if goal not in GOALS:
        raise ValueError("goal: unknown")
    values = {**_product(body), "opening": OPENING[language][goal]}
    return {"captions": [line.format(**values) for line in CAPTIONS[language]]}


def listing(body, language):
    details = body.get("details")
    if not isinstance(details, list) or not 2 <= len(details) <= 3:
        raise ValueError("details: list of 2 or 3")
    points = ", ".join(_text(d, 60, "details") for d in details)
    return {"text": LISTING[language].format(**_product(body), details=points)}


def polish(body, language):
    fields = body.get("fields")
    if not isinstance(fields, dict) or not fields or set(fields) - set(CANVAS_KEYS):
        raise ValueError("fields: plan boxes only")
    for key, value in fields.items():
        _text(value, TEXT_MAX, key)
    return {}


TASKS = {"caption": caption, "listing": listing, "polish": polish}


@bp.post("/ai")
@require_auth
def ai():
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return jsonify(error="send a JSON object"), 400
    task = body.get("task")
    if not isinstance(task, str) or task not in TASKS:
        return jsonify(error="task: caption, listing or polish"), 400
    language = body.get("language")
    if language not in LANGUAGES:
        return jsonify(error="language: bn or en"), 400
    try:
        result = TASKS[task](body, language)
    except ValueError as e:
        return jsonify(error=str(e)), 400
    # Be honest with the caller: this text did not come from an AI
    return jsonify(**result, source="template", fallback=True)