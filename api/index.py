"""STUB - owned by Member 4. Their index.py registers every member's blueprint; Member 1 needs
these two lines in it:
    from auth import bp as auth_bp;       app.register_blueprint(auth_bp)
    from plan_routes import bp as plan_bp; app.register_blueprint(plan_bp)

Run locally:  python api/index.py   ->  http://localhost:5000  (serves public/ and the API)
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))  # so `from db import ...` works on Vercel too

try:  # local `.env` (README: copy .env.example to .env); Vercel injects env vars directly
    from dotenv import load_dotenv  # noqa: E402
    load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))
except ImportError:  # pragma: no cover - dotenv is optional
    pass

from flask import Flask, send_from_directory  # noqa: E402
from ai import bp as ai_bp  # noqa: E402
from auth import bp as auth_bp  # noqa: E402
from content_routes import bp as content_bp  # noqa: E402
from grow_routes import bp as grow_bp  # noqa: E402
from plan_routes import bp as plan_bp  # noqa: E402
from price_routes import bp as price_bp  # noqa: E402

PUBLIC = os.path.join(os.path.dirname(__file__), "..", "public")
app = Flask(__name__, static_folder=PUBLIC, static_url_path="")
app.register_blueprint(auth_bp)
app.register_blueprint(plan_bp)
app.register_blueprint(price_bp)
app.register_blueprint(ai_bp)
app.register_blueprint(content_bp)
app.register_blueprint(grow_bp)


@app.get("/")
def home():
    return send_from_directory(PUBLIC, "index.html")


if __name__ == "__main__":
    os.environ.setdefault("SECRET_KEY", "dev-only-not-secret")
    # 5001, not 5000: macOS AirPlay Receiver already uses port 5000
    app.run(debug=True, host="0.0.0.0", port=int(os.environ.get("PORT", 5001)))