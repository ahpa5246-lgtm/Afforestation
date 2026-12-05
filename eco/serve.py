"""Local/review server; same-origin API. Not configured as a public deployment."""
import argparse
import json
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import BoundedSemaphore, Event, Thread
from urllib.parse import urlsplit

from observations import Monitor
from thermal import ROOT, answer
from strategy import strategy
from canopy_loss import experiment
from heat_preview import experiment as sketch, model as preview_model, MAX_TREES
from strategy import SITES

MONITOR = Monitor()
MODEL = BoundedSemaphore(1)

class Service(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "dist"), **kwargs)

    def reply(self, status, payload):
        body = json.dumps(payload, allow_nan=False, separators=(",", ":")).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_GET(self):
        route = urlsplit(self.path).path
        if route == "/api/capabilities":
            self.reply(200, {"solweig": True, "observations": True})
        elif route == "/api/heat-preview":
            self.reply(200, {"available": preview_model() is not None,
                             "sites": SITES, "maxTrees": MAX_TREES})
        elif route == "/api/environment":
            self.reply(200, MONITOR.read())
        elif route.startswith("/api/"):
            self.reply(404, {"error": "Unknown endpoint"})
        else:
            super().do_GET()

    def do_POST(self):
        route = urlsplit(self.path).path
        if route not in ("/api/thermal", "/api/strategy", "/api/canopy-loss", "/api/heat-preview", "/api/heat-sketch-physics"):
            return self.reply(404, {"error": "Unknown endpoint"})
        if self.headers.get_content_type() != "application/json":
            return self.reply(415, {"error": "Expected application/json"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= 4096:
                return self.reply(413, {"error": "Invalid request length"})
            self.connection.settimeout(8)
            body = json.loads(self.rfile.read(n))
            if not isinstance(body, dict) or (route == "/api/thermal" and type(body.get("case")) is not str):
                raise ValueError("Invalid case")
        except (ValueError, OSError, UnicodeError):
            return self.reply(400, {"error": "Invalid scenario request"})
        if not MODEL.acquire(blocking=False):
            return self.reply(503, {"error": "The model is busy. Try again shortly."})
        try:
            if route == "/api/thermal":
                r = answer(body["case"], body.get("budget"), body.get("water"), body.get("proposals"))
            elif route == "/api/canopy-loss":
                r = experiment(body.get("case"), body.get("percent"), body.get("pattern"))
            elif route in ("/api/heat-preview", "/api/heat-sketch-physics"):
                r = sketch(body.get("case"), body.get("picks"), body.get("budget"), body.get("water"),
                           verified=route == "/api/heat-sketch-physics")
            else:
                r = strategy(body.get("budget"), body.get("water"), body.get("profile"),
                             body.get("focus"), body.get("proposals"))
            self.reply(200, r)
        except ValueError as e:
            self.reply(400, {"error": str(e)})
        except Exception:
            import traceback
            traceback.print_exc()
            self.reply(500, {"error": "Thermal calculation unavailable"})
        finally:
            MODEL.release()

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4173)
    args = parser.parse_args()
    stop = Event()
    def monitor_loop():
        while not stop.is_set():
            MONITOR.refresh()
            stop.wait(MONITOR.interval)
    Thread(target=monitor_loop, daemon=True).start()
    with ThreadingHTTPServer(("127.0.0.1", args.port), Service) as server:
        print(f"VerdantIQ review: http://127.0.0.1:{args.port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            stop.set()

if __name__ == "__main__":
    main()
