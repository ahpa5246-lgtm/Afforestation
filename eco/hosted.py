"""Password-protected, same-origin review service (not the local review server)."""
from collections import deque
from hmac import compare_digest
from os import environ
from threading import Lock
from time import monotonic

from flask import Flask, jsonify, request, send_from_directory

from thermal import ROOT, answer
from strategy import strategy, SITES
from canopy_loss import experiment
from heat_preview import experiment as sketch, model, MAX_TREES

_password = environ.get("VERDANTIQ_REVIEW_PASSWORD", "").encode()
if len(_password) < 20:
    raise RuntimeError("Set a strong VERDANTIQ_REVIEW_PASSWORD")
_dist = ROOT / "dist"
_ready = (_dist / "index.html").is_file() and model() is not None
app = Flask(__name__, static_folder=None)
app.config.update(MAX_CONTENT_LENGTH=4096)
_busy = Lock()
_starts = deque()


@app.before_request
def authenticate():
    if request.endpoint == "health":
        return None
    auth = request.authorization
    if (
        auth
        and auth.type == "basic"
        and auth.username == "review"
        and compare_digest((auth.password or "").encode(), _password)
    ):
        return None
    return "Sign in to the VerdantIQ review.", 401, {
        "WWW-Authenticate": 'Basic realm="VerdantIQ review", charset="UTF-8"'
    }


@app.after_request
def protections(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Robots-Tag"] = "noindex, nofollow"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Frame-Options"] = "DENY"
    if not (response.status_code in (200, 206, 304) and request.path.startswith(("/assets/", "/runtime/cesium/"))):
        response.headers["Cache-Control"] = "no-store"
    else:
        response.headers["Cache-Control"] = "private, max-age=900"
    return response


@app.get("/healthz")
def health():
    return ("ready", 200) if _ready else ("not ready", 503)


@app.get("/api/capabilities")
def capabilities():
    return jsonify(solweig=_ready, observations=False)


@app.get("/api/heat-preview")
def preview_status():
    return jsonify(available=model() is not None, sites=SITES, maxTrees=MAX_TREES)


@app.post("/api/<job>")
def calculate(job):
    if job not in {"heat-preview", "heat-sketch-physics", "thermal", "strategy", "canopy-loss"}:
        return jsonify(error="Unknown endpoint"), 404
    if request.headers.get("Sec-Fetch-Site") == "cross-site":
        return jsonify(error="Open VerdantIQ directly to calculate"), 403
    if not request.is_json:
        return jsonify(error="Expected application/json"), 415
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return jsonify(error="Invalid scenario request"), 400
    if not _busy.acquire(blocking=False):
        return jsonify(error="The model is busy. Try again shortly."), 503
    try:
        now = monotonic()
        while _starts and _starts[0] <= now - 60:
            _starts.popleft()
        if len(_starts) >= 30:
            return jsonify(error="Preview limit reached. Try again in a minute."), 429, {"Retry-After": "60"}
        _starts.append(now)
        case = body.get("case")
        budget = body.get("budget")
        water = body.get("water")
        proposals = body.get("proposals")
        if job in {"heat-preview", "heat-sketch-physics"}:
            value = sketch(case, body.get("picks"), budget, water, verified=job == "heat-sketch-physics")
        elif job == "thermal":
            if not isinstance(case, str):
                raise ValueError("Invalid case")
            value = answer(case, budget, water, proposals)
        elif job == "canopy-loss":
            value = experiment(case, body.get("percent"), body.get("pattern"))
        else:
            value = strategy(budget, water, body.get("profile"), body.get("focus"), proposals)
        return jsonify(value)
    except ValueError as error:
        return jsonify(error=str(error)), 400
    finally:
        _busy.release()


@app.get("/api/<path:unknown>")
def unavailable(unknown):
    if unknown == "environment":
        return jsonify(hostedReview=True, air={"state": "unavailable"}, weather=None)
    return jsonify(error="Unknown endpoint"), 404


@app.get("/")
@app.get("/<path:asset>")
def frontend(asset="index.html"):
    return send_from_directory(_dist, asset, conditional=True)
