"""Authenticated, idempotent saved Market content, keyed by a client-generated ID."""
import re
from datetime import datetime, timezone
from flask import Blueprint, g, jsonify, request
from auth import require_auth
from db import get_db

bp = Blueprint('content', __name__, url_prefix='/api')
TYPES = ('caption', 'listing', 'week_plan', 'marketing_plan')


def clean(body):
    if not isinstance(body, dict):
        raise ValueError('expected an object')
    cid = body.get('id')
    if not isinstance(cid, str) or not re.fullmatch(r'[A-Za-z0-9_-]{8,80}', cid):
        raise ValueError('invalid id')
    kind = body.get('type')
    if kind not in TYPES or body.get('language') not in ('bn', 'en'):
        raise ValueError('invalid type or language')
    result = {'client_id': cid, 'type': kind, 'language': body['language']}
    for field, limit in [('text', 5000), ('product_id', 80)]:
        value = body.get(field, '')
        if not isinstance(value, str) or len(value) > limit:
            raise ValueError('invalid ' + field)
        result[field] = value
    if kind == 'week_plan':
        days = body.get('days')
        if not isinstance(days, list) or len(days) != 7:
            raise ValueError('week plan needs seven days')
        result['days'] = []
        for day in days:
            if not isinstance(day, dict) or not isinstance(day.get('text'), str) or len(day['text']) > 1000 or not isinstance(day.get('done'), bool):
                raise ValueError('invalid day')
            result['days'].append({'text': day['text'], 'done': day['done']})
    return result


def serialize(doc):
    result = {k: doc[k] for k in ('type', 'language', 'text', 'product_id', 'days') if k in doc}
    result['id'] = doc['client_id']
    result['created_at'] = doc['created_at'].isoformat() + 'Z'
    return result


@bp.get('/content')
@require_auth
def list_content():
    return jsonify([serialize(d) for d in get_db().content.find({'user_id': g.user_id}).sort('created_at', -1).limit(500)])


@bp.post('/content')
@require_auth
def save_content():
    try:
        data = clean(request.get_json(silent=True))
    except ValueError as e:
        return jsonify(error=str(e)), 400
    # Compound id guarantees idempotency even if an offline retry races another request.
    key = g.user_id + ':' + data['client_id']
    doc = get_db().content.find_one_and_update({'_id': key, 'user_id': g.user_id},
        {'$set': data, '$setOnInsert': {'user_id': g.user_id, 'created_at': datetime.now(timezone.utc).replace(tzinfo=None)}},
        upsert=True, return_document=True)
    return jsonify(serialize(doc))
