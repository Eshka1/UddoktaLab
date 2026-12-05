"""Product pricing records and idempotent offline changes."""
from flask import Blueprint, g, jsonify

from auth import require_auth
from db import get_db
from records import PUBLIC_FIELDS, amount, as_object, body_object, delete_record, items, list_records, record_id, save_record, words

bp = Blueprint("products", __name__, url_prefix="/api")
SYNC_HANDLERS = {}


def clean_product(raw):
    data = as_object(raw)
    cost_items = []
    for raw_item in items(data.get("cost_items", []), "cost items", 30):
        item = as_object(raw_item)
        kind = item.get("kind", "materials")
        if kind not in ("materials", "labour", "packaging", "transport", "overhead"):
            raise ValueError("invalid cost category")
        cost = {"kind": kind, "label": words(item.get("label", ""), "label", 80)}
        if kind == "labour":
            cost["hours"] = amount(item.get("hours", 0), "hours", 10_000)
            cost["rate"] = amount(item.get("rate", 0), "hourly rate", 100_000)
            cost["amount"] = round(cost["hours"] * cost["rate"], 2)
        else:
            cost["amount"] = amount(item.get("amount", 0), "cost")
        cost_items.append(cost)
    return {
        "name": words(data.get("name", ""), "name", 100, required=True),
        "unit": words(data.get("unit", ""), "unit", 60),
        "cost_items": cost_items,
        "margin": amount(data.get("margin", 35), "margin", 60, 10),
        "price": amount(data.get("price", 0), "price"),
        "market_prices": [amount(value, "market price", minimum=0.01)
                          for value in items(data.get("market_prices", []), "market prices", 3)],
        "fixed_costs": (None if data.get("fixed_costs") is None
                        else amount(data["fixed_costs"], "fixed costs")),
        "special": words(data.get("special", ""), "special points", 200),
    }


def product_change(user_id, action, item_id, data):
    if action == "delete":
        delete_record("products", user_id, item_id)
        return None
    return save_record("products", user_id, item_id, clean_product(data))


SYNC_HANDLERS["products"] = product_change


@bp.get("/products")
@require_auth
def products():
    return jsonify(items=list_records("products", g.user_id))


@bp.post("/products")
@require_auth
def create_product():
    data = body_object()
    return jsonify(product_change(g.user_id, "put", record_id(data.get("id")), data)), 201


@bp.get("/products/<item_id>")
@require_auth
def get_product(item_id):
    product = get_db().products.find_one({"user_id": g.user_id, "id": record_id(item_id)}, PUBLIC_FIELDS)
    if product is None:
        return jsonify(error="product not found"), 404
    return jsonify(product)


@bp.put("/products/<item_id>")
@require_auth
def put_product(item_id):
    return jsonify(product_change(g.user_id, "put", record_id(item_id), body_object()))


@bp.delete("/products/<item_id>")
@require_auth
def remove_product(item_id):
    product_change(g.user_id, "delete", record_id(item_id), None)
    return jsonify(ok=True)


@bp.post("/sync")
@require_auth
def sync():
    changes = items(body_object().get("changes"), "changes", 50)
    accepted = []
    errors = []
    for index, raw in enumerate(changes):
        try:
            change = as_object(raw)
            handler = SYNC_HANDLERS.get(str(change.get("collection")))
            if not handler or change.get("action") not in ("put", "delete") or change.get("id") is None:
                raise ValueError("invalid offline change")
            item_id = record_id(change["id"])
            record = handler(g.user_id, change["action"], item_id, change.get("data"))
            accepted.append({"index": index, "record": record})
        except ValueError as error:
            errors.append({"index": index, "error": str(error)})
    if errors and not accepted:
        return jsonify(error=errors[0]["error"], errors=errors), 400
    return jsonify(items=[change["record"] for change in accepted], accepted=accepted, errors=errors)
