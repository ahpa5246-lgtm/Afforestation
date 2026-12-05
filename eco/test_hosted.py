import os
import unittest
from unittest.mock import patch

try:
    import flask
except ImportError:
    raise unittest.SkipTest("Hosted review dependencies are not installed")
from werkzeug.datastructures import Authorization

with patch.dict(os.environ, {"VERDANTIQ_REVIEW_PASSWORD": "test-only-exceeds-twenty-characters"}):
    import hosted


class HostedTests(unittest.TestCase):
    def setUp(self):
        self.client = hosted.app.test_client()
        self.auth = Authorization("basic", {"username": "review", "password": "test-only-exceeds-twenty-characters"})

    def test_health_and_access_policy(self):
        self.assertIn(self.client.get("/healthz").status_code, [200, 503])
        for path in ["/", "/api/capabilities", "/api/environment", "/assets/anything"]:
            response = self.client.get(path)
            self.assertEqual(response.status_code, 401)
            self.assertIn('Basic realm=', response.headers["WWW-Authenticate"])
            self.assertIn("noindex", response.headers["X-Robots-Tag"])
        self.assertEqual(self.client.get("/api/heat-preview", auth=self.auth).json["available"], True)
        self.assertTrue(self.client.get("/api/environment", auth=self.auth).json["hostedReview"])
        self.assertFalse(self.client.get("/api/capabilities", auth=self.auth).json["observations"])
        for path in ["/api/unknown", "/../eco/hosted.py", "/.git/config"]:
            self.assertEqual(self.client.get(path, auth=self.auth).status_code, 404)

    def test_analysis_rejects_bad_requests(self):
        for data, status, content_type, headers in [
            ("{}", 415, "text/plain", {}),
            ("[]", 400, "application/json", {}),
            ('{"case":"hot","picks":[]}', 400, "application/json", {}),
            (" " * 4097, 413, "application/json", {}),
            ("{}", 403, "application/json", {"Sec-Fetch-Site": "cross-site"}),
        ]:
            self.assertEqual(self.client.post("/api/heat-preview", data=data, content_type=content_type, auth=self.auth, headers=headers).status_code, status)


if __name__ == "__main__":
    unittest.main()
