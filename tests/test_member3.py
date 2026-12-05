"""Tests for Member 3 - AI gateway."""
import io
import json
import os
import sys

os.environ.setdefault("SECRET_KEY", "test-secret-market")
os.environ.pop("MONGODB_URI", None)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "api"))

import pytest  # noqa: E402
import ai      # noqa: E402
import db      # noqa: E402
from index import app as flask_app  # noqa: E402

CAPTION = {"task": "caption", "language": "en", "product": "Mango pickle", "price": 170, "goal": "eid"}


@pytest.fixture(autouse=True)
def no_real_key(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)  # tests never call the real AI


def fake_gemini(monkeypatch, answer):
    sent = []

    def urlopen(req, timeout):
        sent.append(req.data.decode())
        reply = {"candidates": [{"content": {"parts": [{"text": json.dumps(answer)}]}}]}
        return io.BytesIO(json.dumps(reply).encode())

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(ai, "urlopen", urlopen)
    return sent


@pytest.fixture
def client():
    db._db = None  # fresh in-memory database per test
    c = flask_app.test_client()
    token = c.post("/api/auth/guest", json={"language": "en"}).json["token"]
    c.environ_base["HTTP_AUTHORIZATION"] = f"Bearer {token}"
    return c


def test_login_required():
    assert flask_app.test_client().post("/api/ai", json=CAPTION).status_code == 401


def test_caption_gives_three_templates(client):
    r = client.post("/api/ai", json=CAPTION)
    assert r.status_code == 200
    assert len(r.json["captions"]) == 3
    assert "Mango pickle" in r.json["captions"][0]
    assert r.json["source"] == "template" and r.json["fallback"] is True


def test_listing_in_bangla(client):
    r = client.post("/api/ai", json={"task": "listing", "language": "bn", "product": "আচার",
                                     "price": 170, "details": ["ঘরে তৈরি", "টাটকা"]})
    assert r.status_code == 200
    assert "ঘরে তৈরি" in r.json["text"]


def test_polish_falls_back_without_fields(client):
    r = client.post("/api/ai", json={"task": "polish", "language": "en", "fields": {"problem": "x"}})
    assert r.status_code == 200
    assert r.json["fallback"] is True and "fields" not in r.json


@pytest.mark.parametrize("change", [
    {"task": "dance"}, {"task": []}, {"language": "fr"}, {"price": -1}, {"price": "170"},
    {"product": ""}, {"goal": "x"},
])
def test_bad_input_is_rejected(client, change):
    assert client.post("/api/ai", json={**CAPTION, **change}).status_code == 400


def test_non_object_is_rejected(client):
    assert client.post("/api/ai", json=[1]).status_code == 400


def test_ai_answer_is_used(client, monkeypatch):
    fake_gemini(monkeypatch, {"captions": ["a", "b", "c"]})
    r = client.post("/api/ai", json=CAPTION)
    assert r.json == {"captions": ["a", "b", "c"], "source": "ai", "fallback": False}


def test_phone_and_email_are_not_sent(client, monkeypatch):
    sent = fake_gemini(monkeypatch, {"captions": ["a", "b", "c"]})
    client.post("/api/ai", json={**CAPTION, "product": "Pickle 01712-345678 a@b.com", "phone": "01812345678"})
    body = json.loads(sent[0])["contents"][0]["parts"][0]["text"]
    assert "345678" not in body and "a@b.com" not in body and "01812345678" not in body


@pytest.mark.parametrize("answer", [{"captions": ["only one"]}, [], {"captions": [1, 2, 3]}])
def test_unusable_answer_falls_back(client, monkeypatch, answer):
    fake_gemini(monkeypatch, answer)
    assert client.post("/api/ai", json=CAPTION).json["source"] == "template"


def test_network_failure_falls_back(client, monkeypatch):
    def broken(req, timeout):
        raise OSError("no internet")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(ai, "urlopen", broken)
    r = client.post("/api/ai", json=CAPTION)
    assert r.status_code == 200 and r.json["source"] == "template"


def test_only_20_ai_calls_a_day(client, monkeypatch):
    sent = fake_gemini(monkeypatch, {"captions": ["a", "b", "c"]})
    sources = [client.post("/api/ai", json=CAPTION).json["source"] for _ in range(22)]
    assert sources == ["ai"] * 20 + ["template"] * 2
    assert len(sent) == 20


def test_templates_without_a_key_use_no_turns(client):
    client.post("/api/ai", json=CAPTION)
    assert db.get_db().ai_usage.count_documents({}) == 0


def test_each_user_has_their_own_count(client, monkeypatch):
    fake_gemini(monkeypatch, {"captions": ["a", "b", "c"]})
    for _ in range(21):
        client.post("/api/ai", json=CAPTION)
    token = client.post("/api/auth/guest", json={"language": "en"}).json["token"]
    r = client.post("/api/ai", json=CAPTION, headers={"Authorization": f"Bearer {token}"})
    assert r.json["source"] == "ai"


NOTE = {"id": "c1", "type": "caption", "language": "en", "text": "Hello"}


def test_content_needs_login():
    assert flask_app.test_client().get("/api/content").status_code == 401


def test_save_list_and_update(client):
    assert client.post("/api/content", json=NOTE).status_code == 201
    client.post("/api/content", json={**NOTE, "text": "Changed"})
    items = client.get("/api/content?type=caption").json
    assert [i["text"] for i in items] == ["Changed"]
    assert "user_id" not in items[0] and items[0]["created_at"]


def test_users_cannot_see_each_other(client):
    client.post("/api/content", json={**NOTE, "user_id": "someone-else"})
    token = client.post("/api/auth/guest", json={"language": "en"}).json["token"]
    assert client.get("/api/content", headers={"Authorization": f"Bearer {token}"}).json == []
    assert len(client.get("/api/content").json) == 1


def test_week_plan_is_saved(client):
    days = [{"type": "product", "done": False}] * 7
    r = client.post("/api/content", json={"type": "week_plan", "language": "bn", "week": "2026-11-30", "days": days})
    assert r.status_code == 201 and len(r.json["days"]) == 7


@pytest.mark.parametrize("change", [{"type": "x"}, {"text": ""}, {"language": "fr"}, {"id": "../x"}])
def test_bad_content_is_rejected(client, change):
    assert client.post("/api/content", json={**NOTE, **change}).status_code == 400