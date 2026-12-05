"""Member 1 backend tests. Run: pytest -q  (uses in-memory mongomock, no Atlas needed)"""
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


def register(client, phone="01712345678", pin="1234"):
    return client.post("/api/auth/register", json={"phone": phone, "name": "Shathi", "pin": pin, "language": "bn"})


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_register_login_and_pin_is_hashed(client):
    r = register(client, phone="+880 1712-345678")
    assert r.status_code == 201 and r.json["user"]["name"] == "Shathi"
    stored = db.get_db().users.find_one({"phone": "01712345678"})
    assert stored["pin_hash"] != "1234"
    assert register(client).status_code == 409
    r = client.post("/api/auth/login", json={"phone": "01712345678", "pin": "1234"})
    assert r.status_code == 200 and r.json["token"]


@pytest.mark.parametrize("body,err", [
    ({"phone": "12345", "name": "A", "pin": "1234"}, "invalid_phone"),
    ({"phone": "01712345678", "name": "", "pin": "1234"}, "invalid_name"),
    ({"phone": "01712345678", "name": "A", "pin": "12a4"}, "invalid_pin"),
])
def test_register_validation(client, body, err):
    r = client.post("/api/auth/register", json=body)
    assert r.status_code == 400 and r.json["error"] == err


def test_lockout_after_five_wrong_pins(client):
    register(client)
    for _ in range(5):
        assert client.post("/api/auth/login", json={"phone": "01712345678", "pin": "0000"}).status_code == 401
    r = client.post("/api/auth/login", json={"phone": "01712345678", "pin": "1234"})
    assert r.status_code == 429  # even the right PIN is refused while locked


def test_bangla_phone_and_pin_can_be_used_for_the_same_account(client):
    created = register(client, phone="০১৭১২৩৪৫৬৭৮", pin="১২৩৪")
    assert created.status_code == 201
    signed_in = client.post("/api/auth/login", json={"phone": "01712345678", "pin": "1234"})
    assert signed_in.status_code == 200 and signed_in.json["user"]["id"] == created.json["user"]["id"]


def test_unknown_phone_looks_like_wrong_pin(client):
    r = client.post("/api/auth/login", json={"phone": "01900000000", "pin": "1234"})
    assert r.status_code == 401 and r.json["error"] == "wrong_login"


def test_plan_needs_login(client):
    assert client.get("/api/plan").status_code == 401
    assert client.get("/api/plan", headers=auth("forged.token")).status_code == 401


def test_guest_saves_and_loads_plan(client):
    token = client.post("/api/auth/guest", json={"language": "en"}).json["token"]
    plan = {
        "idea_score": 62,
        "idea_answers": {"q1": "yes", "q6": "no"},
        "canvas": {"problem": "No homemade pickle in town"},
        "market": {"customers": {"age": "25_45", "place": "Rangpur", "where": ["haat"]},
                   "competitors": [{"name": "Stall", "price": 150, "quality": "same", "good": "cheap"}]},
        "costs": [{"name": "Jars", "amount": 3000, "type": "one_time"},
                  {"name": "Gas", "amount": 600, "type": "monthly"}],
    }
    r = client.put("/api/plan", json=plan, headers=auth(token))
    assert r.status_code == 200, r.json
    got = client.get("/api/plan", headers=auth(token)).json
    assert got["idea_score"] == 62 and got["costs"][1]["amount"] == 600 and got["updated_at"].endswith("Z")


def test_users_cannot_see_each_other(client):
    a = client.post("/api/auth/guest").json["token"]
    b = client.post("/api/auth/guest").json["token"]
    original = client.get("/api/plan", headers=auth(b)).json["canvas"]
    client.put("/api/plan", json={"canvas": {"problem": "private to the first guest"}}, headers=auth(a))
    assert client.get("/api/plan", headers=auth(b)).json["canvas"] == original


@pytest.mark.parametrize("bad", [
    {"idea_score": 101},
    {"idea_score": True},
    {"idea_answers": {"q9": "yes"}},
    {"canvas": {"hacker": "x"}},
    {"canvas": {"problem": "x" * 601}},
    {"costs": [{"name": "Gas", "amount": -5, "type": "monthly"}]},
    {"costs": [{"name": "Gas", "amount": 5, "type": "yearly"}]},
    {"market": {"competitors": [{}, {}, {}, {}]}},
    {"user_id": "someone-else"},
    [],
])
def test_plan_rejects_bad_input(client, bad):
    token = client.post("/api/auth/guest").json["token"]
    assert client.put("/api/plan", json=bad, headers=auth(token)).status_code == 400
