"""Member 4 backend tests: Grow dashboard, sales log, lesson progress and the guest seed.

Run: pytest -q  (uses in-memory mongomock, no Atlas needed)
"""
import os
import sys

os.environ["SECRET_KEY"] = "test-secret"
os.environ.pop("MONGODB_URI", None)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "api"))

import pytest  # noqa: E402

import db  # noqa: E402
from index import app  # noqa: E402


@pytest.fixture
def client():
    db._db = None  # fresh in-memory database per test
    return app.test_client()


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def guest(client):
    return client.post("/api/auth/guest", json={"language": "bn"}).json["token"]


def test_grow_blueprint_is_registered():
    rules = {rule.rule for rule in app.url_map.iter_rules()}
    assert {"/api/dashboard", "/api/sales", "/api/lessons/progress",
            "/api/assistant", "/api/grow/demo"} <= rules


def test_dashboard_needs_login(client):
    assert client.get("/api/dashboard").status_code == 401


def test_guest_demo_seed_fills_the_dashboard(client):
    token = guest(client)
    r = client.post("/api/grow/demo", headers=auth(token))
    assert r.status_code == 200 and r.json["seeded"] is True
    # seeding is idempotent
    assert client.post("/api/grow/demo", headers=auth(token)).json["seeded"] is False

    dash = client.get("/api/dashboard", headers=auth(token))
    assert dash.status_code == 200
    body = dash.json
    assert body["steps"]["plan"] is True          # the sample plan counts as done
    assert any(product["name"] for product in body["products"])
    assert any(item["type"] == "week_plan" for item in body["content"])
    # the sample business already has a priced product and a marketing plan, so every
    # module step counts as done and the dashboard points at the lessons
    assert body["steps"] == {"plan": True, "price": True, "market": True}
    assert body["next_step"] == "learn"


def test_sales_record_lifecycle(client):
    token = guest(client)
    sale = {"product_id": "demo-pickle", "name": "আমের আচার", "qty": 2,
            "unit_price": 170, "unit_cost": 110, "date": "2020-01-01"}
    r = client.post("/api/sales", json=sale, headers=auth(token))
    assert r.status_code == 201, r.json
    items = client.get("/api/sales", headers=auth(token)).json["items"]
    assert len(items) == 1 and items[0]["qty"] == 2

    assert client.delete("/api/sales/" + items[0]["id"], headers=auth(token)).status_code == 200
    assert client.get("/api/sales", headers=auth(token)).json["items"] == []


def test_lesson_progress_and_tips(client):
    token = guest(client)
    r = client.post("/api/lessons/progress",
                    json={"kind": "lesson", "lesson": "profit", "score": 3}, headers=auth(token))
    assert r.status_code == 201 and r.json["id"] == "lesson-profit"

    r = client.post("/api/lessons/progress",
                    json={"kind": "tip", "text": "কম খরচে শুরু করুন"}, headers=auth(token))
    assert r.status_code == 201 and r.json["id"].startswith("tip-")

    items = client.get("/api/lessons/progress", headers=auth(token)).json["items"]
    assert {item["kind"] for item in items} == {"lesson", "tip"}

    tip = next(item for item in items if item["kind"] == "tip")
    assert client.delete("/api/lessons/progress/" + tip["id"], headers=auth(token)).status_code == 200
    items = client.get("/api/lessons/progress", headers=auth(token)).json["items"]
    assert [item["kind"] for item in items] == ["lesson"]


def test_sales_rejects_future_dates_and_bad_quantities(client):
    token = guest(client)
    base = {"product_id": "demo-pickle", "name": "Jar", "qty": 1,
            "unit_price": 170, "unit_cost": 110, "date": "2020-01-01"}
    assert client.post("/api/sales", json={**base, "qty": 0}, headers=auth(token)).status_code == 400
    assert client.post("/api/sales", json={**base, "date": "2999-01-01"},
                       headers=auth(token)).status_code == 400


def test_register_without_secret_key_returns_a_clear_error(client, monkeypatch):
    monkeypatch.delenv("SECRET_KEY", raising=False)
    r = client.post("/api/auth/register",
                    json={"phone": "01712345678", "name": "Shathi", "pin": "1234"})
    assert r.status_code == 503 and r.json["error"] == "server_not_configured"
