"""Integration checks for the pricing, marketing and Grow modules."""
import io
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))
import ai
import db
from index import app


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("SECRET_KEY", "isolated-test-key")
    monkeypatch.delenv("MONGODB_URI", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.setattr(db, "_db", None)
    return app.test_client()


def guest(client, lang="en"):
    response = client.post("/api/auth/guest", json={"language": lang})
    assert response.status_code == 201
    return {"Authorization": "Bearer " + response.json["token"]}


def test_shathi_demo_has_linked_data(client):
    headers = guest(client)
    plan = client.get("/api/plan", headers=headers).json
    assert plan["idea_score"] == 62
    assert sum(item["amount"] for item in plan["costs"] if item["type"] == "monthly") == 2000
    product, = client.get("/api/products", headers=headers).json["items"]
    assert product["price"] == 170 and sum(row["amount"] for row in product["cost_items"]) == 110
    content = client.get("/api/content", headers=headers).json["items"]
    assert sum(item["type"] == "caption" for item in content) == 3
    dashboard = client.get("/api/dashboard", headers=headers).json
    assert dashboard["steps"] == {"plan": True, "price": True, "market": True}
    assert dashboard["posts"] == {"planned": 5, "done": 0}


def test_product_sync_retries_are_idempotent_and_isolated(client):
    first, second = guest(client), guest(client)
    product = {"name": "Tea", "price": 40, "cost_items": [{"kind": "labour", "hours": 0.5, "rate": 40}]}
    edit = {"collection": "products", "action": "put", "id": "tea", "data": product}
    for _ in range(2):
        response = client.post("/api/sync", headers=first, json={"changes": [edit]})
        assert response.status_code == 200 and response.json["items"][0]["cost_items"][0]["amount"] == 20
    assert [item["id"] for item in client.get("/api/products", headers=first).json["items"]].count("tea") == 1
    assert client.get("/api/products/tea", headers=first).json["name"] == "Tea"
    assert client.get("/api/products/tea", headers=second).status_code == 404
    assert all(item["id"] != "tea" for item in client.get("/api/products", headers=second).json["items"])
    assert client.delete("/api/products/tea", headers=second).status_code == 200
    assert any(item["id"] == "tea" for item in client.get("/api/products", headers=first).json["items"])
    assert client.delete("/api/products/tea", headers=first).status_code == 200
    assert all(item["id"] != "tea" for item in client.get("/api/products", headers=first).json["items"])


def test_assistant_uses_owned_context_and_removes_contact_data(client, monkeypatch):
    headers = guest(client)
    monkeypatch.setenv("GEMINI_API_KEY", "model-test-placeholder")
    requests = []

    def fake_model(request, timeout):
        requests.append(json.loads(json.loads(request.data)["contents"][0]["parts"][0]["text"]))
        answer = {"candidates": [{"content": {"parts": [{"text": json.dumps({"text": "Try a smaller batch."})}]}}]}
        return io.BytesIO(json.dumps(answer).encode())

    monkeypatch.setattr(ai, "urlopen", fake_model)
    response = client.post("/api/assistant", headers=headers,
                           json={"question": "Should I sell a smaller jar? 01712345678", "language": "en"})
    assert response.json == {"text": "Try a smaller batch."}
    assert "01712345678" not in requests[0]["question"]
    assert requests[0]["products"][0]["unit_cost"] == 110
    assert requests[0]["products"][0]["break_even_units"] == 34
    assert requests[0]["products"][0]["margin_percent"] == 35.3


def test_ai_limit_and_template_fallback(client, monkeypatch):
    headers = guest(client, "bn")
    payload = {"task": "caption", "product": "আমের আচার", "price": 170, "goal": "eid", "language": "bn"}
    result = client.post("/api/ai", headers=headers, json=payload).json
    assert result["fallback"] and len(result["captions"]) == 3
    assert "ঈদ" in result["captions"][0]
    assert all("বৈশাখ" not in line for line in result["captions"])
    monkeypatch.setenv("GEMINI_API_KEY", "model-test-placeholder")
    user_id = str(db.get_db().users.find_one()["_id"])
    assert [ai.reserve_call(user_id) for _ in range(ai.LIMIT + 1)] == [True] * ai.LIMIT + [False]
    assert client.post("/api/ai", headers=headers, json=payload).json["fallback"]


def test_ai_uses_valid_polish_and_falls_back_for_a_short_listing(client, monkeypatch):
    headers = guest(client)
    monkeypatch.setenv("GEMINI_API_KEY", "model-test-placeholder")
    answers = iter([{"fields": {"problem": "Town buyers want homemade food."}},
                    {"text": "Too short to serve as a listing."}])

    def fake_model(_request, timeout):
        response = {"candidates": [{"content": {"parts": [{"text": json.dumps(next(answers))}]}}]}
        return io.BytesIO(json.dumps(response).encode())

    monkeypatch.setattr(ai, "urlopen", fake_model)
    polish = client.post("/api/ai", headers=headers,
                         json={"task": "polish", "fields": {"problem": "A sample problem"}}).json
    assert polish == {"fields": {"problem": "Town buyers want homemade food."}}
    listing = client.post("/api/ai", headers=headers, json={
        "task": "listing", "product": "Pickle", "price": 170, "language": "en",
        "points": ["homemade mango pickle in oil", "small batches only", "made in Rangpur"],
    }).json
    assert listing["fallback"] and 60 <= len(listing["text"].split()) <= 80


def test_quiz_best_score_and_sales_follow_the_account(client):
    first, second = guest(client), guest(client)
    quiz = {"kind": "lesson", "lesson": "profit"}
    for score in (3, 1):
        assert client.post("/api/lessons/progress", json={**quiz, "score": score}, headers=first).status_code == 201
    assert client.get("/api/lessons/progress", headers=first).json["items"][0]["score"] == 3
    assert client.get("/api/lessons/progress", headers=second).json["items"] == []
    sale = {"product_id": "demo-pickle", "name": "Pickle", "qty": 5, "unit_price": 170, "unit_cost": 110, "date": "2026-01-01"}
    assert client.post("/api/sales", headers=first, json=sale).status_code == 201
    assert client.get("/api/sales", headers=first).json["items"][0]["qty"] == 5
    assert client.get("/api/sales", headers=second).json["items"] == []
