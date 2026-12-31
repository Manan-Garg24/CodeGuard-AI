import json
import os
from typing import Literal, Optional
import httpx
from pydantic import BaseModel, Field, ValidationError
from app.analyzers.secret_scanner import redact_secrets
from app.schemas import ChangedFileInput, FindingOutput

MAX_PROMPT_DIFF_CHARS = 24000
DEFAULT_GEMINI_MODEL = "gemini-2.5-flash"


class AiFindingItem(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    category: Literal[
        "bug",
        "security",
        "code_quality",
        "performance",
        "code_smell",
        "secret",
        "dependency",
        "logic",
    ]
    severity: Literal["critical", "high", "medium", "low", "info"]
    file_path: str = Field(min_length=1)
    line_number: Optional[int] = Field(default=None, ge=1)
    explanation: str = Field(min_length=5)
    why_it_matters: Optional[str] = None
    evidence: Optional[str] = None
    suggested_fix: Optional[str] = None
    suggested_test: Optional[str] = None
    confidence: Optional[float] = Field(default=0.75, ge=0.0, le=1.0)


class AiReviewPayload(BaseModel):
    pr_summary: str = Field(min_length=5)
    overall_summary: str = Field(min_length=5)
    findings: list[AiFindingItem] = Field(default_factory=list)


def build_redacted_prompt(
    repo_name: str,
    pr_number: int,
    pr_title: str,
    files: list[ChangedFileInput],
    static_findings: list[FindingOutput],
) -> str:
    sections: list[str] = []
    remaining = MAX_PROMPT_DIFF_CHARS

    for f in files:
        if not f.patch or remaining <= 0:
            continue
        safe_patch = redact_secrets(f.patch)
        if len(safe_patch) > remaining:
            safe_patch = safe_patch[:remaining] + "\n... [truncated due to token budget]"
        remaining -= len(safe_patch)
        sections.append(f"### File: {f.filename} ({f.status})\n```diff\n{safe_patch}\n```")

    existing_notes = "\n".join(
        f"- [{item.source}] {item.severity.upper()} in {item.file_path}: {item.title}"
        for item in static_findings
    ) or "None"

    diffs_block = "\n\n".join(sections) or "No text patches available."

    return f"""You are CodeGuard AI, a senior security and software engineer mentoring a developer.
Review this GitHub pull request conservatively. Report only concrete, evidence-backed issues visible in the diff.
Do not invent vulnerabilities or claim code is 100% bug-free. Explain issues in clear, beginner-friendly language.

Repository: {repo_name}
PR #{pr_number}: {pr_title}

Already detected by deterministic scanners (do not duplicate these verbatim):
{existing_notes}

Redacted Code Changes:
{diffs_block}

Return strictly valid JSON matching this structure:
{{
  "pr_summary": "2-3 sentence summary of what this PR changes",
  "overall_summary": "Short review conclusion and top priority actions",
  "findings": [
    {{
      "title": "Short issue title",
      "category": "bug|security|code_quality|performance|code_smell|dependency|logic",
      "severity": "critical|high|medium|low|info",
      "file_path": "relative/path.ext",
      "line_number": 12,
      "explanation": "Beginner-friendly explanation of the issue",
      "why_it_matters": "Impact if left unfixed",
      "evidence": "Short relevant snippet from diff",
      "suggested_fix": "Concrete fix recommendation",
      "suggested_test": "Recommended unit or integration test case",
      "confidence": 0.8
    }}
  ]
}}"""


def parse_ai_response_json(raw_text: str) -> AiReviewPayload:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()

    parsed = json.loads(cleaned)
    return AiReviewPayload.model_validate(parsed)


async def run_ai_review(
    repo_name: str,
    pr_number: int,
    pr_title: str,
    files: list[ChangedFileInput],
    static_findings: list[FindingOutput],
    transport: httpx.AsyncBaseTransport | None = None,
) -> tuple[AiReviewPayload | None, bool, str | None]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None, False, "gemini-ai (API key not configured)"

    if not any(f.patch for f in files):
        return None, False, "gemini-ai (no patch diffs to review)"

    model = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    prompt = build_redacted_prompt(repo_name, pr_number, pr_title, files, static_findings)

    request_body = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.2,
            "responseMimeType": "application/json",
        },
    }

    try:
        async with httpx.AsyncClient(timeout=30.0, transport=transport) as client:
            response = await client.post(
                url,
                headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                json=request_body,
            )
    except httpx.TimeoutException:
        return None, False, "gemini-ai (request timed out)"
    except httpx.HTTPError as exc:
        return None, False, f"gemini-ai (network error: {exc.__class__.__name__})"

    if response.status_code == 429:
        return None, False, "gemini-ai (rate limit exceeded)"
    if response.status_code >= 400:
        return None, False, f"gemini-ai (HTTP {response.status_code})"

    try:
        data = response.json()
        candidates = data.get("candidates") or []
        parts = candidates[0]["content"]["parts"] if candidates else []
        raw_text = parts[0]["text"] if parts else ""
        if not raw_text:
            return None, False, "gemini-ai (empty response)"
        validated = parse_ai_response_json(raw_text)
        return validated, True, None
    except (KeyError, IndexError, TypeError, json.JSONDecodeError, ValidationError):
        return None, False, "gemini-ai (invalid structured output)"
