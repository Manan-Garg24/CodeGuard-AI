import os
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI, Header, HTTPException
from app.analyzers.pipeline import get_tool_availability, run_pipeline
from app.schemas import AnalyzeRequest, AnalyzeResponse

ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)

app = FastAPI(title="CodeGuard AI Analysis Service", version="0.2.0")


def verify_internal_api_key(x_api_key: str | None) -> None:
    expected = os.getenv("AI_SERVICE_API_KEY", "")
    if expected and x_api_key != expected:
        raise HTTPException(status_code=401, detail="Invalid AI service API key.")


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "ai-service",
        "tools": get_tool_availability(),
        "gemini_configured": bool(os.getenv("GEMINI_API_KEY")),
    }


@app.post("/analyze", response_model=AnalyzeResponse)
async def analyze_pull_request(
    payload: AnalyzeRequest,
    x_api_key: str | None = Header(default=None),
):
    verify_internal_api_key(x_api_key)

    findings, tools_executed, tools_unavailable, ai_pr_summary, ai_overall_summary = (
        await run_pipeline(payload)
    )

    file_count = len(payload.files)
    total_additions = sum(f.additions for f in payload.files)
    total_deletions = sum(f.deletions for f in payload.files)

    pr_summary = ai_pr_summary or (
        f"PR #{payload.pr_number} ({payload.pr_title}) by @{payload.pr_author} "
        f"modifies {file_count} file(s) (+{total_additions} / -{total_deletions}) "
        f"from {payload.head_branch} into {payload.base_branch}."
    )

    executed_text = ", ".join(tools_executed) if tools_executed else "none"
    base_status = (
        f"Analysis completed with {len(findings)} finding(s). "
        f"Executed: {executed_text}. "
        f"Unavailable: {', '.join(tools_unavailable) if tools_unavailable else 'none'}."
    )
    overall_summary = (
        f"{ai_overall_summary} ({base_status})" if ai_overall_summary else base_status
    )

    return AnalyzeResponse(
        pr_summary=pr_summary,
        overall_summary=overall_summary,
        findings=findings,
        tools_executed=tools_executed,
        tools_unavailable=tools_unavailable,
    )
