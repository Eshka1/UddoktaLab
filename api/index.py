"""Serve the Flask API and the static app for local development."""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))  # so `from db import ...` works on Vercel too

from flask import Flask, jsonify, redirect, send_from_directory  # noqa: E402
from pymongo.errors import ServerSelectionTimeoutError  # noqa: E402
from werkzeug.exceptions import ServiceUnavailable  # noqa: E402
from dotenv import load_dotenv  # noqa: E402

from auth import bp as auth_bp  # noqa: E402
from plan_routes import bp as plan_bp  # noqa: E402
from product_routes import bp as product_bp  # noqa: E402
from ai import bp as ai_bp  # noqa: E402
from content_routes import bp as content_bp  # noqa: E402
from grow_routes import bp as grow_bp  # noqa: E402

load_dotenv()
PUBLIC = os.path.join(os.path.dirname(__file__), "..", "public")
app = Flask(__name__, static_folder=None if os.environ.get("VERCEL") else PUBLIC, static_url_path="")
app.config["MAX_CONTENT_LENGTH"] = 256 * 1024
for blueprint in (auth_bp, plan_bp, product_bp, ai_bp, content_bp, grow_bp):
    app.register_blueprint(blueprint)


@app.errorhandler(ValueError)
def invalid_data(error):
    return jsonify(error=str(error)), 400


@app.errorhandler(ServiceUnavailable)
@app.errorhandler(ServerSelectionTimeoutError)
def unavailable(_error):
    return jsonify(error="service unavailable"), 503


@app.get("/")
def home():
    if os.environ.get("VERCEL"):
        return redirect("/index.html")
    return send_from_directory(PUBLIC, "index.html")


if __name__ == "__main__":
    os.environ.setdefault("SECRET_KEY", "dev-only-not-secret")
    # 5001, not 5000: macOS AirPlay Receiver already uses port 5000
    app.run(host="127.0.0.1", port=int(os.environ.get("PORT", 5001)))
