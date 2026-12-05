"""Tests for Member 2 – Price module (product CRUD + sync endpoint)."""
import os
import sys

os.environ.setdefault("SECRET_KEY", "test-secret-price")
os.environ.pop("MONGODB_URI", None)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'api'))

import pytest  # noqa: E402
import db      # noqa: E402
from index import app as flask_app  # noqa: E402

AUTH = '/api/auth'
PROD = '/api/products'
SYNC = '/api/sync'


@pytest.fixture
def client():
    db._db = None  # fresh in-memory database per test
    return flask_app.test_client()


def _register_and_login(client, phone='01700000001'):
    r = client.post(f'{AUTH}/register', json={'phone': phone, 'pin': '1234', 'name': 'Demo'})
    assert r.status_code in (200, 201)
    return r.json['token']


def _auth(token):
    return {'Authorization': f'Bearer {token}'}


# ── CRUD ─────────────────────────────────────────────────────────────────────

def test_list_products_requires_login(client):
    r = client.get(PROD)
    assert r.status_code == 401


def test_list_products_empty(client):
    token = _register_and_login(client)
    r = client.get(PROD, headers=_auth(token))
    assert r.status_code == 200
    assert r.json == []


def test_create_product(client):
    token = _register_and_login(client)
    r = client.post(PROD, json={'name': 'আমের আচার', 'unit': 'বয়াম'}, headers=_auth(token))
    assert r.status_code == 201
    p = r.json
    assert p['name'] == 'আমের আচার'
    assert p['unit'] == 'বয়াম'
    assert p['cost_items'] == []
    assert 'id' in p


def test_create_product_requires_name(client):
    token = _register_and_login(client)
    r = client.post(PROD, json={'unit': 'বয়াম'}, headers=_auth(token))
    assert r.status_code == 400


def test_create_product_with_cost_items(client):
    token = _register_and_login(client)
    r = client.post(PROD, json={
        'name': 'চানাচুর', 'unit': 'পিস',
        'cost_items': [{'label': 'কাঁচামাল', 'amount': 50}, {'label': 'প্যাকেট', 'amount': 10}],
        'margin': 0.4
    }, headers=_auth(token))
    assert r.status_code == 201
    assert len(r.json['cost_items']) == 2
    assert r.json['margin'] == 0.4


def test_update_product(client):
    token = _register_and_login(client)
    created = client.post(PROD, json={'name': 'পণ্য', 'unit': 'পিস'}, headers=_auth(token)).json
    pid = created['id']

    r = client.put(f'{PROD}/{pid}', json={'name': 'নতুন পণ্য', 'cost_items': [{'label': 'খরচ', 'amount': 100}]},
                   headers=_auth(token))
    assert r.status_code == 200
    assert r.json['name'] == 'নতুন পণ্য'
    assert r.json['cost_items'][0]['amount'] == 100


def test_delete_product(client):
    token = _register_and_login(client)
    created = client.post(PROD, json={'name': 'পণ্য', 'unit': 'পিস'}, headers=_auth(token)).json
    pid = created['id']

    r = client.delete(f'{PROD}/{pid}', headers=_auth(token))
    assert r.status_code == 200

    r2 = client.get(PROD, headers=_auth(token))
    assert r2.json == []


def test_cannot_access_another_users_product(client):
    t1 = _register_and_login(client, phone='01700000001')
    r = client.post(f'{AUTH}/register', json={'phone': '01700000002', 'pin': '5678', 'name': 'User2'})
    assert r.status_code in (200, 201)
    t2 = r.json['token']

    created = client.post(PROD, json={'name': 'পণ্য', 'unit': 'পিস'}, headers=_auth(t1)).json
    pid = created['id']

    # User 2 cannot update or delete user 1's product
    r_upd = client.put(f'{PROD}/{pid}', json={'name': 'হ্যাক'}, headers=_auth(t2))
    assert r_upd.status_code == 404

    r_del = client.delete(f'{PROD}/{pid}', headers=_auth(t2))
    assert r_del.status_code == 404


def test_margin_validation(client):
    token = _register_and_login(client)
    # Margin outside 0.10-0.60 should fail
    r = client.post(PROD, json={'name': 'পণ্য', 'unit': 'পিস', 'margin': 0.8}, headers=_auth(token))
    assert r.status_code == 400


# ── SYNC ─────────────────────────────────────────────────────────────────────

def test_sync_creates_product_from_local_id(client):
    token = _register_and_login(client)
    r = client.post(SYNC, json={'products': [
        {'id': 'local_abc123', 'name': 'সিঙ্গারা', 'unit': 'পিস',
         'cost_items': [{'label': 'ময়দা', 'amount': 20}], 'margin': 0.3}
    ]}, headers=_auth(token))
    assert r.status_code == 200
    products = r.json['products']
    assert len(products) == 1
    assert products[0]['name'] == 'সিঙ্গারা'
    assert len(products[0]['cost_items']) == 1


def test_sync_updates_existing_product_by_mongo_id(client):
    token = _register_and_login(client)
    created = client.post(PROD, json={'name': 'পণ্য', 'unit': 'পিস'}, headers=_auth(token)).json
    pid = created['id']

    r = client.post(SYNC, json={'products': [
        {'id': pid, 'name': 'পণ্য', 'unit': 'পিস',
         'cost_items': [{'label': 'খরচ', 'amount': 50}], 'margin': 0.35}
    ]}, headers=_auth(token))
    assert r.status_code == 200
    products = r.json['products']
    assert len(products) == 1
    assert products[0]['cost_items'][0]['amount'] == 50
    assert products[0]['margin'] == 0.35


def test_sync_deduplicates_by_name_unit(client):
    """Sending the same local_* product twice should not create duplicates."""
    token = _register_and_login(client)
    payload = {'products': [
        {'id': 'local_dup', 'name': 'ডুপ পণ্য', 'unit': 'পিস',
         'cost_items': [{'label': 'খরচ', 'amount': 30}], 'margin': 0.3}
    ]}
    client.post(SYNC, json=payload, headers=_auth(token))
    r = client.post(SYNC, json=payload, headers=_auth(token))
    assert r.status_code == 200
    assert len(r.json['products']) == 1


def test_sync_ignores_invalid_items(client):
    token = _register_and_login(client)
    r = client.post(SYNC, json={'products': [
        'not a dict',
        {'id': 'local_bad', 'name': '', 'unit': 'পিস'},  # empty name
        {'id': 'local_ok', 'name': 'ভালো পণ্য', 'unit': 'পিস', 'margin': 0.3}
    ]}, headers=_auth(token))
    assert r.status_code == 200
    products = r.json['products']
    assert len(products) == 1
    assert products[0]['name'] == 'ভালো পণ্য'
