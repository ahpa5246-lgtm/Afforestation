"""Same-origin hosted preview; guest access requires explicit configuration."""
from collections import deque
from datetime import timedelta
from hashlib import sha256
from json import dumps
from hmac import compare_digest, digest
from os import environ
from secrets import token_urlsafe
from threading import Lock, Thread
from time import monotonic

from flask import Flask, jsonify, redirect, render_template, request, send_from_directory, session, url_for

from thermal import ROOT, answer
from strategy import strategy, SITES
from canopy_loss import experiment
from compound import experiment as compound_weather
from observations import Monitor
from heat_preview import experiment as sketch, model, MAX_TREES

_public = environ.get("VERDANTIQ_PUBLIC_ACCESS") == "1"
_password = environ.get("VERDANTIQ_REVIEW_PASSWORD", "").encode() if not _public else b""
if not _public and len(_password) < 20:
    raise RuntimeError("Set a strong VERDANTIQ_REVIEW_PASSWORD")
_dist = ROOT / "dist"
_ready = (_dist / "index.html").is_file() and model() is not None
app = Flask(__name__, static_folder=None)
app.config.update(
    MAX_CONTENT_LENGTH=4096, SESSION_COOKIE_NAME="verdantiq_review",
    SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SECURE=True,
    SESSION_COOKIE_SAMESITE="Lax", PERMANENT_SESSION_LIFETIME=timedelta(hours=8),
    SESSION_REFRESH_EACH_REQUEST=False,
)
if not _public:
    app.secret_key = digest(_password, b"VerdantIQ review session v1", sha256)
_monitor = Monitor(model_feeds=True)
_busy = Lock()
_starts = deque()


_attempts = deque()
_attempt_lock = Lock()
_jobs = {}
_jobs_lock = Lock()
_RETAIN_SECONDS = 600


def _throttle(events, now, limit):
    while events and events[0] <= now - 60:
        events.popleft()
    if len(events) >= limit:
        return True
    events.append(now)
    return False


@app.before_request
def authenticate():
    if _public:
        if request.endpoint == "login":
            return redirect(url_for("frontend"), code=303)
        return None
    if request.endpoint in {"health", "login"} or session.get("review") is True:
        return None
    if request.path.startswith("/api/"):
        return jsonify(error="Review session expired. Reload the page to sign in again."), 401
    return redirect(url_for("login"), code=303)


def _login_page(error=None, username="", status=200):
    token = session.get("csrf")
    if not token:
        token = session["csrf"] = token_urlsafe(24)
    return render_template("review.html", csrf=token, error=error, username=username), status, {
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
    }


@app.route("/login", methods=["GET", "POST"])
def login():
    if session.get("review") is True:
        return redirect(url_for("frontend"), code=303)
    if request.method == "GET":
        return _login_page()
    csrf = session.get("csrf")
    if request.headers.get("Sec-Fetch-Site") == "cross-site" or not csrf or not compare_digest(
        request.form.get("csrf", "").encode(), csrf.encode()
    ):
        return _login_page("Please try signing in again.", status=400)
    username = request.form.get("username", "").strip()[:80]
    candidate = request.form.get("password", "")
    with _attempt_lock:
        if _throttle(_attempts, monotonic(), 30):
            return _login_page("Too many attempts. Try again in one minute.", username, 429)
    if username != "review" or not compare_digest(candidate.encode(), _password):
        return _login_page("That username or review password is incorrect.", username, 401)
    session.clear()
    session["review"] = True
    session.permanent = True
    return redirect(url_for("frontend"), code=303)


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


@app.errorhandler(413)
def too_large(_error):
    if request.path.startswith("/api/"):
        return jsonify(error="The request is too large."), 413
    if _public:
        return "The request is too large.", 413
    return _login_page("The sign-in request is too large.", status=413)


@app.get("/api/capabilities")
def capabilities():
    return jsonify(solweig=_ready, observations=True, regionalAir=True, compoundWeather=_ready)


@app.get("/api/heat-preview")
def preview_status():
    return jsonify(available=model() is not None, sites=SITES, maxTrees=MAX_TREES)


def _run(job, body):
    case, budget, water = (body.get(k) for k in ("case", "budget", "water"))
    proposals = body.get("proposals")
    if job in {"heat-preview", "heat-sketch-physics"}:
        return sketch(case, body.get("picks"), budget, water, verified=job == "heat-sketch-physics")
    if job == "thermal":
        if not isinstance(case, str):
            raise ValueError("Invalid case")
        return answer(case, budget, water, proposals)
    if job == "compound-weather":
        return compound_weather(body.get("settings"), budget, water, proposals)
    if job == "canopy-loss":
        return experiment(case, body.get("percent"), body.get("pattern"))
    return strategy(budget, water, body.get("profile"), body.get("focus"), proposals)


def _result(job, body):
    try:
        return 200, _run(job, body)
    except ValueError as error:
        return 400, {"error": str(error)}
    except Exception:
        app.logger.exception("Unsuccessful thermal calculation")
        return 500, {"error": "The model could not complete this calculation. No result was saved."}


def _forget_old(now):
    older = [(j, r["finished"]) for j, r in _jobs.items() if r["finished"] is not None]
    for j, end in sorted(older, key=lambda item: item[1]):
        if len(_jobs) > 5 or now - end > _RETAIN_SECONDS:
            _jobs.pop(j, None)


def _job_response(job_id, record):
    if record["finished"] is None:
        return jsonify(jobId=job_id, state="running"), 202, {"Retry-After": "2"}
    return jsonify(record["data"]), record["status"]


def _complete(job_id, job, body):
    try:
        status, data = _result(job, body)
        with _jobs_lock:
            _jobs[job_id].update(finished=monotonic(), status=status, data=data)
    finally:
        with _jobs_lock:
            _busy.release()


def _start_strategy(body):
    key = dumps(body, sort_keys=True, separators=(",", ":"))
    with _jobs_lock:
        now = monotonic()
        _forget_old(now)
        for job_id, record in _jobs.items():
            if record["key"] == key and (record["finished"] is None or record["status"] == 200):
                return _job_response(job_id, record)
        if not _busy.acquire(blocking=False):
            return jsonify(error="The server is running another simulation. Try again in a moment."), 503
        if _throttle(_starts, now, 30):
            _busy.release()
            return jsonify(error="Preview limit reached. Try again in a minute."), 429, {"Retry-After": "60"}
        job_id = token_urlsafe(18)
        _jobs[job_id] = record = {"key": key, "finished": None}
        try:
            Thread(target=_complete, args=(job_id, "strategy", body), daemon=True).start()
        except RuntimeError:
            _jobs.pop(job_id, None)
            _busy.release()
            raise
        return _job_response(job_id, record)


@app.get("/api/jobs/<job_id>")
def job_status(job_id):
    with _jobs_lock:
        _forget_old(monotonic())
        record = _jobs.get(job_id)
        if record is None:
            return jsonify(error="This calculation has expired or the server restarted. Run it again."), 404
        return _job_response(job_id, record)


@app.post("/api/<job>")
def calculate(job):
    if job not in {"heat-preview", "heat-sketch-physics", "thermal", "strategy", "canopy-loss", "compound-weather"}:
        return jsonify(error="Unknown endpoint"), 404
    if request.headers.get("Sec-Fetch-Site") == "cross-site":
        return jsonify(error="Open VerdantIQ directly to calculate"), 403
    if not request.is_json:
        return jsonify(error="Expected application/json"), 415
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return jsonify(error="Invalid scenario request"), 400
    if job == "strategy":
        return _start_strategy(body)
    if not _busy.acquire(blocking=False):
        return jsonify(error="The server is running another simulation. Try again in a moment."), 503
    try:
        if _throttle(_starts, monotonic(), 30):
            return jsonify(error="Preview limit reached. Try again in a minute."), 429, {"Retry-After": "60"}
        status, value = _result(job, body)
        return jsonify(value), status
    finally:
        _busy.release()


@app.get("/api/environment")
def environment():
    return jsonify(_monitor.read())


@app.get("/api/<path:unknown>")
def unavailable(unknown):
    return jsonify(error="Unknown endpoint"), 404


@app.get("/")
@app.get("/<path:asset>")
def frontend(asset="index.html"):
    return send_from_directory(_dist, asset, conditional=True)
