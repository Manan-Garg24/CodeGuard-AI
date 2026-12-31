import json
import os
import unittest
import httpx
from fastapi.testclient import TestClient

from app.main import app
from app.analyzers.ai_reviewer import (
    build_redacted_prompt,
    parse_ai_response_json,
    run_ai_review,
)
from app.analyzers.secret_scanner import mask_secret_value, redact_secrets
from app.schemas import ChangedFileInput


class AiServiceUnitTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_health_endpoint(self):
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "ok")

    def test_analyze_rejects_bad_api_key(self):
        os.environ["AI_SERVICE_API_KEY"] = "unit-test-key"
        res = self.client.post(
            "/analyze",
            headers={"X-API-Key": "wrong"},
            json={"repository_full_name": "a/b", "pr_number": 1, "pr_title": "Test"},
        )
        self.assertEqual(res.status_code, 401)

    def test_secret_masking_and_prompt_redaction(self):
        fake_gh = "ghp_" + "1234567890abcdefghij1234567890abcdef"
        self.assertEqual(mask_secret_value(fake_gh), "ghp_***ef")
        redacted = redact_secrets(f"const k = '{fake_gh}';")
        self.assertNotIn(fake_gh, redacted)
        self.assertIn("[REDACTED_SECRET]", redacted)

        prompt = build_redacted_prompt(
            "org/repo",
            1,
            "Test",
            [ChangedFileInput(filename="a.js", status="added", patch=f"+const t='{fake_gh}';")],
            [],
        )
        self.assertNotIn(fake_gh, prompt)

    def test_ai_review_validation_and_error_handling(self):
        payload = {
            "pr_summary": "Updates helper",
            "overall_summary": "One issue found",
            "findings": [
                {
                    "title": "Null check missing",
                    "category": "bug",
                    "severity": "medium",
                    "file_path": "a.js",
                    "line_number": 4,
                    "explanation": "Value may be null.",
                }
            ],
        }
        parsed = parse_ai_response_json(f"```json\n{json.dumps(payload)}\n```")
        self.assertEqual(len(parsed.findings), 1)

        import asyncio

        os.environ["GEMINI_API_KEY"] = "fake-gemini-key"
        files = [ChangedFileInput(filename="a.js", status="modified", patch="+return x;")]

        rl = httpx.MockTransport(lambda req: httpx.Response(429, json={"error": "rate"}))
        res, ok, note = asyncio.run(
            run_ai_review("org/repo", 1, "Test", files, [], transport=rl)
        )
        self.assertFalse(ok)
        self.assertIn("rate limit", note)


if __name__ == "__main__":
    unittest.main()
