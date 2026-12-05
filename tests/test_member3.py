"""Tests for Member 3 - AI gateway."""
import os
import sys

os.environ.setdefault("SECRET_KEY", "test-secret-market")
os.environ.pop("MONGODB_URI", None)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "api"))

import pytest  # noqa: E402
import db      # noqa: E402
from index import app as flask_app  # noqa: E402

CAPTION = {"task": "caption", "language": "en", "product": "Mango pickle", "price": 170, "goal": "eid"}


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