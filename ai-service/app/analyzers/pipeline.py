import shutil
import tempfile
from pathlib import Path
from app.analyzers.ai_reviewer import run_ai_review
from app.analyzers.secret_scanner import find_gitleaks_binary, redact_secrets, run_gitleaks
from app.analyzers.static_scanner import find_semgrep_binary, run_semgrep
from app.schemas import AnalyzeRequest, FindingOutput


def extract_added_lines_from_patch(patch: str) -> str:
    added = []
    for line in patch.splitlines():
        if line.startswith("+") and not line.startswith("+++"):
            added.append(line[1:])
    return "\n".join(added)


def materialize_patch_files(base_dir: Path, files) -> list[Path]:
    written: list[Path] = []
    for item in files:
        if not item.patch:
            continue
        safe_rel = Path(item.filename.lstrip("/\\"))
        if safe_rel.is_absolute() or ".." in safe_rel.parts:
            continue
        target = (base_dir / safe_rel).resolve()
        if base_dir.resolve() not in target.parents and target != base_dir.resolve():
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        content = extract_added_lines_from_patch(item.patch)
        if content.strip():
            target.write_text(content, encoding="utf-8", errors="replace")
            written.append(target)
    return written


def get_tool_availability() -> dict[str, bool]:
    return {
        "semgrep": find_semgrep_binary() is not None,
        "gitleaks": find_gitleaks_binary() is not None,
        "npm": shutil.which("npm") is not None,
        "pip_audit": shutil.which("pip-audit") is not None,
    }


async def run_pipeline(
    payload: AnalyzeRequest,
) -> tuple[list[FindingOutput], list[str], list[str], str | None, str | None]:
    tools_executed: list[str] = []
    tools_unavailable: list[str] = []
    findings: list[FindingOutput] = []

    with tempfile.TemporaryDirectory(prefix="codeguard_") as tmp_dir:
        tmp_path = Path(tmp_dir)
        code_dir = tmp_path / "code"
        report_dir = tmp_path / "reports"
        code_dir.mkdir(parents=True, exist_ok=True)
        report_dir.mkdir(parents=True, exist_ok=True)

        written = materialize_patch_files(code_dir, payload.files)

        if written:
            semgrep_findings, semgrep_ok, semgrep_note = run_semgrep(code_dir)
            if semgrep_ok:
                tools_executed.append("semgrep")
                findings.extend(semgrep_findings)
            elif semgrep_note:
                tools_unavailable.append(semgrep_note)

            gitleaks_findings, gitleaks_ok, gitleaks_note = run_gitleaks(code_dir, report_dir)
            if gitleaks_ok:
                tools_executed.append("gitleaks")
                findings.extend(gitleaks_findings)
            elif gitleaks_note:
                tools_unavailable.append(gitleaks_note)
        else:
            tools_unavailable.append("scanners skipped (no patch text in PR files)")

    ai_payload, ai_ok, ai_note = await run_ai_review(
        repo_name=payload.repository_full_name,
        pr_number=payload.pr_number,
        pr_title=payload.pr_title,
        files=payload.files,
        static_findings=findings,
    )

    ai_pr_summary = None
    ai_overall_summary = None
    if ai_ok and ai_payload:
        tools_executed.append("gemini-ai")
        ai_pr_summary = ai_payload.pr_summary
        ai_overall_summary = ai_payload.overall_summary
        for item in ai_payload.findings:
            findings.append(
                FindingOutput(
                    source="ai",
                    verification_status="potential",
                    category=item.category,
                    severity=item.severity,
                    title=item.title,
                    file_path=item.file_path,
                    line_number=item.line_number,
                    explanation=item.explanation,
                    why_it_matters=item.why_it_matters,
                    evidence=redact_secrets(item.evidence) if item.evidence else None,
                    suggested_fix=item.suggested_fix,
                    suggested_test=item.suggested_test,
                    confidence=item.confidence,
                )
            )
    elif ai_note:
        tools_unavailable.append(ai_note)

    return findings, tools_executed, tools_unavailable, ai_pr_summary, ai_overall_summary
