import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from app.analyzers.secret_scanner import redact_secrets
from app.schemas import FindingOutput

DEFAULT_RULES_PATH = Path(__file__).resolve().parent.parent / "rules" / "codeguard_rules.yaml"

SEVERITY_MAP = {
    "ERROR": "high",
    "WARNING": "medium",
    "INFO": "low",
}


def find_semgrep_binary() -> str | None:
    custom = os.getenv("SEMGREP_PATH")
    if custom and Path(custom).exists():
        return custom

    venv_candidate = Path(sys.executable).parent / ("semgrep.exe" if os.name == "nt" else "semgrep")
    if venv_candidate.exists():
        return str(venv_candidate)

    return shutil.which("semgrep")


def _read_code_snippet(file_path: Path, line_number: int | None) -> str:
    if not line_number or not file_path.exists():
        return ""
    try:
        lines = file_path.read_text(encoding="utf-8", errors="replace").splitlines()
        if 1 <= line_number <= len(lines):
            return lines[line_number - 1].strip()
    except OSError:
        return ""
    return ""


def _first_str(value) -> str | None:
    if isinstance(value, list) and value:
        return str(value[0])
    if isinstance(value, str):
        return value
    return None


def run_semgrep(target_dir: Path) -> tuple[list[FindingOutput], bool, str | None]:
    binary = find_semgrep_binary()
    if not binary:
        return [], False, "semgrep (not installed)"

    config = os.getenv("SEMGREP_CONFIG") or str(DEFAULT_RULES_PATH)
    semgrep_tmp = target_dir.parent / ".semgrep"
    semgrep_tmp.mkdir(parents=True, exist_ok=True)

    env = os.environ.copy()
    env["SEMGREP_SEND_METRICS"] = "off"
    env["SEMGREP_SETTINGS_FILE"] = str(semgrep_tmp / "settings.yml")
    env["SEMGREP_USER_LOG_FILE"] = str(semgrep_tmp / "semgrep.log")
    env["SEMGREP_VERSION_CACHE_PATH"] = str(semgrep_tmp / "version")
    env["PYTHONUTF8"] = "1"

    try:
        proc = subprocess.run(
            [binary, "--config", config, "--json", "--quiet", "--metrics=off", str(target_dir)],
            capture_output=True,
            text=True,
            env=env,
            timeout=45,
            check=False,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        return [], False, f"semgrep (execution failed: {exc.__class__.__name__})"

    if not proc.stdout.strip():
        if proc.returncode == 0:
            return [], True, None
        return [], False, "semgrep (failed to produce output)"

    try:
        payload = json.loads(proc.stdout)
    except json.JSONDecodeError:
        return [], False, "semgrep (invalid JSON output)"

    findings: list[FindingOutput] = []
    for item in payload.get("results", []):
        extra = item.get("extra", {})
        metadata = extra.get("metadata", {})
        raw_path = item.get("path", "unknown")
        try:
            rel_path = str(Path(raw_path).relative_to(target_dir)).replace("\\", "/")
        except ValueError:
            rel_path = str(raw_path).replace("\\", "/")

        sev = SEVERITY_MAP.get(str(extra.get("severity", "")).upper(), "medium")
        rule_id = item.get("check_id") or "semgrep-rule"
        message = extra.get("message") or "Static analysis rule matched."
        line_number = item.get("start", {}).get("line")
        raw_lines = str(extra.get("lines") or "").strip()
        if not raw_lines or raw_lines.lower() == "requires login":
            raw_lines = _read_code_snippet(Path(raw_path), line_number)
        evidence = redact_secrets(raw_lines)

        findings.append(
            FindingOutput(
                source="semgrep",
                verification_status="verified",
                category="security" if metadata.get("category") == "security" else "code_quality",
                severity=sev,
                title=rule_id.split(".")[-1].replace("-", " ").title(),
                file_path=rel_path,
                line_number=line_number,
                rule_id=rule_id,
                cwe_id=_first_str(metadata.get("cwe")),
                owasp_category=_first_str(metadata.get("owasp")),
                explanation=message,
                why_it_matters="Deterministic static analysis matched a known unsafe code pattern.",
                evidence=evidence[:400] if evidence else None,
                suggested_fix="Refactor the flagged pattern to use safe, parameterized, or validated alternatives.",
                confidence=0.9,
            )
        )

    return findings, True, None
