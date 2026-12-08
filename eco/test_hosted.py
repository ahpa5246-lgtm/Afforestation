import os
from threading import Event
from time import sleep
import unittest
from unittest.mock import patch

try:
    import flask
except ImportError:
    raise unittest.SkipTest("Hosted review dependencies are not installed")

PASSWORD = "test-only-exceeds-twenty-characters"
with patch.dict(os.environ, {"VERDANTIQ_REVIEW_PASSWORD": PASSWORD, "VERDANTIQ_PUBLIC_ACCESS": "0"}):
    import hosted

BASE = "https://review.test"


class HostedTests(unittest.TestCase):
    def setUp(self):
        self.client = hosted.app.test_client()
        self.addCleanup(hosted._attempts.clear)
        self.addCleanup(hosted._jobs.clear)
        self.addCleanup(hosted._starts.clear)

    def get(self, path, **kw):
        return self.client.get(path, base_url=BASE, **kw)

    def post(self, path, **kw):
        return self.client.post(path, base_url=BASE, **kw)

    def login(self):
        form = self.get("/login")
        self.assertIn(b'name="password"', form.data)
        with self.client.session_transaction(base_url=BASE) as session:
            token = session["csrf"]
        return self.post("/login", data={"username": "review", "password": PASSWORD, "csrf": token})

    def test_health_and_access_policy(self):
        self.assertIn(self.get("/healthz").status_code, [200, 503])
        for path in ["/", "/assets/anything"]:
            response = self.get(path)
            self.assertEqual(response.status_code, 303)
            self.assertTrue(response.headers["Location"].endswith("/login"))
            self.assertNotIn("WWW-Authenticate", response.headers)
            self.assertIn("noindex", response.headers["X-Robots-Tag"])
        self.assertEqual(self.get("/api/heat-preview").status_code, 401)
        self.assertEqual(self.get("/api/jobs/example").status_code, 401)
        self.assertEqual(self.get("/api/environment").status_code, 401)
        signed = self.login()
        self.assertEqual(signed.status_code, 303)
        self.assertEqual(signed.headers["Location"], "/")
        cookie = signed.headers["Set-Cookie"]
        for flag in ("Secure", "HttpOnly", "SameSite=Lax"):
            self.assertIn(flag, cookie)
        self.assertEqual(self.get("/api/heat-preview").json["available"], True)
        with patch("hosted._monitor.read", return_value={"air": {"state": "unavailable"}}):
            env = self.get("/api/environment")
            self.assertEqual(env.json["air"]["state"], "unavailable")
            self.assertEqual(env.headers["Cache-Control"], "no-store")
        self.assertTrue(self.get("/api/capabilities").json["observations"])
        for path in ["/api/unknown", "/../eco/hosted.py", "/.git/config"]:
            self.assertEqual(self.get(path).status_code, 404)

    def test_public_mode_opens_frontend_and_analysis_without_a_session(self):
        with patch.object(hosted, "_public", True, create=True):
            home = self.get("/")
            self.assertEqual(home.status_code, 200)
            self.assertIn(b"VerdantIQ", home.data)
            home.close()
            self.assertNotIn("Set-Cookie", home.headers)
            capabilities = self.get("/api/capabilities")
            self.assertEqual(capabilities.status_code, 200)
            self.assertTrue(capabilities.json["observations"])
            self.assertNotIn("Set-Cookie", capabilities.headers)
            self.assertEqual(self.get("/login").headers.get("Location"), "/")
            self.assertEqual(self.get("/api/jobs/expired").status_code, 404)
            for path in ["/api/unknown", "/../eco/hosted.py", "/.git/config"]:
                self.assertEqual(self.get(path).status_code, 404)
            self.assertEqual(self.post("/api/strategy", json={},
                                       headers={"Sec-Fetch-Site": "cross-site"}).status_code, 403)

    def test_bad_login_leaves_both_fields_on_page(self):
        self.get("/login")
        with self.client.session_transaction(base_url=BASE) as session:
            token = session["csrf"]
        form = dict(username="review", password="incorrect", csrf=token)
        wrong = self.post("/login", data=form)
        self.assertEqual(wrong.status_code, 401)
        self.assertNotIn("WWW-Authenticate", wrong.headers)
        self.assertIn(b'name="username" value="review"', wrong.data)
        self.assertIn(b'name="password"', wrong.data)
        self.assertNotIn(b'value="incorrect"', wrong.data)
        form["password"] = PASSWORD
        self.assertEqual(self.post("/login", data=form, headers={"Sec-Fetch-Site": "cross-site"}).status_code, 400)
        self.assertEqual(self.get("/api/capabilities").status_code, 401)
        self.assertEqual(self.post("/login", data=form).status_code, 303)
        self.assertEqual(self.get("/api/capabilities").status_code, 200)

    def test_analysis_rejects_bad_requests(self):
        self.login()
        for data, status, content_type, headers in [
            ("{}", 415, "text/plain", {}),
            ("[]", 400, "application/json", {}),
            ('{"case":"hot","picks":[]}', 400, "application/json", {}),
            (" " * 4097, 413, "application/json", {}),
            ("{}", 403, "application/json", {"Sec-Fetch-Site": "cross-site"}),
        ]:
            self.assertEqual(self.post("/api/heat-preview", data=data, content_type=content_type, headers=headers).status_code, status)

    def test_strategy_polling_deduplication_and_independent_error(self):
        self.login()
        release = Event()
        started = Event()
        request = dict(budget=0, water=0, profile="mixed", focus="heat", proposals={})
        def solver(*args):
            started.set()
            if not release.wait(2):
                raise RuntimeError("Test job did not release")
            return {"best": "existing", "budget": 0}
        with patch.object(hosted, "strategy", side_effect=solver) as mock:
            first = self.post("/api/strategy", json=request)
            self.assertTrue(started.wait(1))
            self.assertEqual(first.status_code, 202)
            job = first.json["jobId"]
            self.assertEqual(self.post("/api/strategy", json=request).json["jobId"], job)
            self.assertEqual(self.get("/api/jobs/" + job).status_code, 202)
            self.assertEqual(self.post("/api/strategy", json={**request, "budget": 1}).status_code, 503)
            self.assertEqual(self.get("/healthz").status_code, 200)
            release.set()
            for _ in range(100):
                result = self.get("/api/jobs/" + job)
                if result.status_code != 202:
                    break
                sleep(.01)
            self.assertEqual(result.status_code, 200)
            self.assertEqual(result.json["best"], "existing")
            self.assertEqual(self.post("/api/strategy", json=request).status_code, 200)
            self.assertEqual(mock.call_count, 1)
        self.assertEqual(self.get("/api/jobs/expired").status_code, 404)
        bad = self.post("/api/strategy", json={**request, "budget": False})
        self.assertEqual(bad.status_code, 202)
        for _ in range(100):
            result = self.get("/api/jobs/" + bad.json["jobId"])
            if result.status_code != 202:
                break
            sleep(.01)
        self.assertEqual(result.status_code, 400)


if __name__ == "__main__":
    unittest.main()
