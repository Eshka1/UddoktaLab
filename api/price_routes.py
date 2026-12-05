"""Member 2 - Product CRUD and offline sync.

GET    /api/products           list the user's products
POST   /api/products           create a product
PUT    /api/products/<id>       update a product
DELETE /api/products/<id>       delete a product
POST   /api/sync               offline-safe bulk upsert, returns full product list
"""
from datetime import datetime, timezone
from numbers import Real

from bson import ObjectId
from bson.errors import InvalidId
from flask import Blueprint, g, jsonify, request

from auth import require_auth
from db import get_db

bp = Blueprint("price", __name__, url_prefix="/api")

LABEL_MAX = 80
NAME_MAX = 80
UNIT_MAX = 40
COST_ITEMS_MAX = 30
MARKET_PRICES_MAX = 3


def _now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _text(value, limit, field):
    if value is None:
        return ""
    if not isinstance(value, str) or len(value) > limit:
        raise ValueError(f"{field}: text up to {limit} chars")
    return value.strip()


def _number(value, field):
    if isinstance(value, bool) or not isinstance(value, Real):
        raise ValueError(f"{field}: must be a number")
    n = float(value)
    if n < 0 or n > 100_000_000:
        raise ValueError(f"{field}: number 0 to 100,000,000")
    return n


def _cost_items(value):
    if not isinstance(value, list):
        raise ValueError("cost_items: must be a list")
    out = []
    for i, item in enumerate(value[:COST_ITEMS_MAX]):
        if not isinstance(item, dict):
            raise ValueError(f"cost_items[{i}]: must be an object")
        label = _text(item.get("label"), LABEL_MAX, f"cost_items[{i}].label")
        if not label:
            raise ValueError(f"cost_items[{i}].label: required")
        amount = _number(item.get("amount", 0), f"cost_items[{i}].amount")
        out.append({"label": label, "amount": amount})
    return out


def _market_prices(value):
    if not isinstance(value, list):
        raise ValueError("market_prices: must be a list")
    return [_number(p, f"market_prices[{i}]") for i, p in enumerate(value[:MARKET_PRICES_MAX])]


def clean_product(body):
    out = {}
    if "name" in body:
        name = _text(body["name"], NAME_MAX, "name")
        if not name:
            raise ValueError("name: required")
        out["name"] = name
    if "unit" in body:
        out["unit"] = _text(body["unit"], UNIT_MAX, "unit")
    if "cost_items" in body:
        out["cost_items"] = _cost_items(body["cost_items"])
    if "margin" in body:
        m = body["margin"]
        if isinstance(m, bool) or not isinstance(m, Real):
            raise ValueError("margin: must be a number")
        m = float(m)
        if not 0.1 <= m <= 0.6:
            raise ValueError("margin: 0.10 to 0.60")
        out["margin"] = m
    if "price" in body:
        out["price"] = _number(body["price"], "price")
    if "market_prices" in body:
        out["market_prices"] = _market_prices(body["market_prices"])
    return out


def _serialize(doc):
    if doc is None:
        return None
    return {
        "id": str(doc["_id"]),
        "user_id": doc["user_id"],
        "name": doc.get("name", ""),
        "unit": doc.get("unit", ""),
        "cost_items": doc.get("cost_items", []),
        "margin": doc.get("margin", 0.3),
        "price": doc.get("price", 0),
        "market_prices": doc.get("market_prices", []),
        "updated_at": doc["updated_at"].isoformat() + "Z"
        if isinstance(doc.get("updated_at"), datetime)
        else None,
    }


def _user_products():
    return list(get_db().products.find({"user_id": g.user_id}))


@bp.get("/products")
@require_auth
def list_products():
    return jsonify([_serialize(d) for d in _user_products()])


@bp.post("/products")
@require_auth
def create_product():
    body = request.get_json(silent=True) or {}
    try:
        data = clean_product(body)
    except ValueError as e:
        return jsonify(error=str(e)), 400
    if "name" not in data:
        return jsonify(error="name: required"), 400
    data.update({"user_id": g.user_id, "updated_at": _now()})
    result = get_db().products.insert_one(data)
    data["_id"] = result.inserted_id
    return jsonify(_serialize(data)), 201


@bp.put("/products/<product_id>")
@require_auth
def update_product(product_id):
    try:
        oid = ObjectId(product_id)
    except (InvalidId, TypeError):
        return jsonify(error="invalid id"), 400
    body = request.get_json(silent=True) or {}
    try:
        data = clean_product(body)
    except ValueError as e:
        return jsonify(error=str(e)), 400
    if not data:
        return jsonify(error="nothing to update"), 400
    data["updated_at"] = _now()
    result = get_db().products.find_one_and_update(
        {"_id": oid, "user_id": g.user_id},
        {"$set": data},
        return_document=True,
    )
    if result is None:
        return jsonify(error="not found"), 404
    return jsonify(_serialize(result))


@bp.delete("/products/<product_id>")
@require_auth
def delete_product(product_id):
    try:
        oid = ObjectId(product_id)
    except (InvalidId, TypeError):
        return jsonify(error="invalid id"), 400
    result = get_db().products.delete_one({"_id": oid, "user_id": g.user_id})
    if result.deleted_count == 0:
        return jsonify(error="not found"), 404
    return jsonify(ok=True)


@bp.post("/sync")
@require_auth
def sync():
    """Offline sync: client sends full local product list; server upserts each and returns server truth."""
    body = request.get_json(silent=True) or {}
    items = body.get("products", [])
    if not isinstance(items, list):
        return jsonify(error="products: must be a list"), 400

    db = get_db()
    for item in items[:100]:
        if not isinstance(item, dict):
            continue
        try:
            data = clean_product(item)
        except ValueError:
            continue
        if not data.get("name"):
            continue

        client_id = item.get("id", "")
        data["user_id"] = g.user_id
        data["updated_at"] = _now()

        try:
            oid = ObjectId(client_id)
            # Try to update an existing doc owned by this user
            matched = db.products.find_one_and_update(
                {"_id": oid, "user_id": g.user_id},
                {"$set": data},
                return_document=True,
            )
            if matched:
                continue
        except (InvalidId, TypeError):
            pass

        # local_* id or unrecognised ObjectId.
        # Safety-net: avoid duplicates by name+unit deduplication.
        if data.get("name"):
            existing = db.products.find_one(
                {"user_id": g.user_id, "name": data["name"], "unit": data.get("unit", "")}
            )
            if existing:
                db.products.update_one({"_id": existing["_id"]}, {"$set": data})
                continue

        db.products.insert_one(data)

    return jsonify(products=[_serialize(d) for d in _user_products()])
