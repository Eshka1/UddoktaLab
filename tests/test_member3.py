"""Member 3 gateway and content tests; no AI key or network required."""
import os
import sys
import pytest

os.environ['SECRET_KEY'] = 'test-secret'
os.environ.pop('MONGODB_URI', None)
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'api'))
import db
import ai
from index import app


@pytest.fixture
def client(monkeypatch):
    db._db = None
    monkeypatch.delenv('GEMINI_API_KEY', raising=False)
    return app.test_client()


def guest(client):
    token = client.post('/api/auth/guest', json={}).json['token']
    return {'Authorization': 'Bearer ' + token}


def test_gateway_requires_auth_and_validates(client):
    assert client.post('/api/ai', json={}).status_code == 401
    h = guest(client)
    for body in ({'task': 'caption', 'product': ''}, {'task': 'other'},
                 {'task': 'caption', 'product': 'pickle', 'price': -1},
                 {'task': 'polish', 'fields': {'phone': '123'}}):
        assert client.post('/api/ai', json=body, headers=h).status_code == 400


def test_gateway_fallback_for_both_languages_and_polish(client):
    h = guest(client)
    for lang in ('bn', 'en'):
        r = client.post('/api/ai', json={'task': 'caption', 'product': 'pickle', 'price': 170,
                                         'goal': 'eid', 'language': lang}, headers=h)
        assert r.status_code == 200 and r.json['fallback'] and len(r.json['captions']) == 3
        assert all('pickle' in c and '170' in c for c in r.json['captions'])
        r = client.post('/api/ai', json={'task': 'listing', 'product': 'pickle', 'language': lang}, headers=h)
        assert r.json['fallback'] and 'pickle' in r.json['text']
    r = client.post('/api/ai', json={'task': 'polish', 'fields': {'problem': 'Call 01712345678'}}, headers=h)
    assert r.json['fallback'] and '01712345678' not in r.json['fields']['problem']


def test_gateway_quota_and_provider_failure(client, monkeypatch):
    h = guest(client)
    monkeypatch.setenv('GEMINI_API_KEY', 'not-a-real-key')
    calls = []
    def fake(data, key):
        calls.append(data)
        return {'captions': ['a', 'b', 'c']}
    monkeypatch.setattr(ai, 'generate', fake)
    for _ in range(21):
        r = client.post('/api/ai', json={'task':'caption','product':'pickle','name':'private','price': 170}, headers=h)
    assert len(calls) == 20 and r.json['fallback']
    assert 'name' not in calls[0]
    other = guest(client)
    monkeypatch.setattr(ai, 'generate', lambda *args: (_ for _ in ()).throw(TimeoutError()))
    assert client.post('/api/ai', json={'task':'listing','product':'pickle'}, headers=other).json['fallback']


def test_content_is_owned_idempotent_and_validated(client):
    a, b = guest(client), guest(client)
    assert client.get('/api/content').status_code == 401
    item = {'id':'caption_123', 'type':'caption', 'language':'bn', 'text':'hello', 'product_id':''}
    assert client.post('/api/content', json=item, headers=a).status_code == 200
    item['text'] = 'edited'
    assert client.post('/api/content', json=item, headers=a).json['text'] == 'edited'
    assert len(client.get('/api/content', headers=a).json) == 1
    assert client.get('/api/content', headers=b).json == []
    client.post('/api/content', json=item, headers=b)
    assert len(client.get('/api/content', headers=b).json) == 1
    assert client.post('/api/content', json={'id':'week_plan','type':'week_plan','language':'en','days':[]}, headers=a).status_code == 400
    week = {'id':'week_plan','type':'week_plan','language':'en', 'days':[{'text':'post', 'done':False} for _ in range(7)]}
    assert client.post('/api/content', json=week, headers=a).json['days'] == week['days']
