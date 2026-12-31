import json
import os
import re
import shutil
import subprocess
from pathlib import Path
from app.schemas import FindingOutput

SECRET_PATTERNS = [
    re.compile(r"gh[pousr]_[A-Za-z0-9_]{20,}"),
    re.compile(r"github_pat_[A-Za-z0-9_]{20,}"),
    re.compile(r"AIza[0-9A-Za-z\-_]{30,}"),
    re.compile(r"sk-[A-Za-z0-9]{20,}"),
    re.compile(r"AKIA[0-9A-Z]{16}"),
    re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    re.compile(r"Bearer\s+[A-Za-z0-9\-._~+/]+=*"),
]


def mask_secret_value(secret: str) -> str:
    value = str(secret or "")
    if len(value) <= 8:
        return "****"
    return f"{value[:4]}***{value[-2:]}"


def redact_secrets(text: str) -> str:
    redacted = text
    for pattern in SECRET_PATTERNS:
        redacted = pattern.sub("[REDACTED_SECRET]", redacted)
    return redacted


def find_gitleaks_binary() -> str | None:
    custom = os.getenv("GITLEAKS_PATH")
    if custom and Path(custom).exists():
        return custom
    found = shutil.which("gitleaks")
    if found:
        return found
    if os.name == "nt":
        winget_dir = Path.home() / "AppData" / "Local" / "Microsoft" / "WinGet"
        winget_link = winget_dir / "Links" / "gitleaks.exe"
        if winget_link.exists():
            return str(winget_link)
        pkg_match = next((winget_dir / "Packages").glob("Gitleaks.Gitleaks*/gitleaks.exe"), None)
        if pkg_match and pkg_match.exists():
            return str(pkg_match)
    return None


def run_gitleaks(target_dir: Path, report_dir: Path) -> tuple[list[FindingOutput], bool, str | None]:
    binary = find_gitleaks_binary()
    if not binary:
        return [], False, "gitleaks (not installed)"

    report_path = report_dir / "gitleaks-report.json"

    try:
        subprocess.run(
            [
                binary,
                "detect",
                "--source",
                str(target_dir),
                "--no-git",
                "--report-format",
                "json",
                "--report-path",
                str(report_path),
                "--exit-code",
                "0",
            ],
            capture_output=True,
            text=True,
            timeout=30,
            check=False,
        )
    except (OSError, subprocess.SubprocessError) as exc:
        return [], False, f"gitleaks (execution failed: {exc.__class__.__name__})"

    if not report_path.exists():
        return [], True, None

    try:
        raw_items = json.loads(report_path.read_text(encoding="utf-8") or "[]")
    except json.JSONDecodeError:
        return [], True, None

    findings: list[FindingOutput] = []
    for item in raw_items:
        rule_id = item.get("RuleID") or "secret-leak"
        description = item.get("Description") or "Potential hardcoded secret detected."
        file_rel = item.get("File") or "unknown"
        try:
            file_rel = str(Path(file_rel).relative_to(target_dir)).replace("\\", "/")
        except ValueError:
            file_rel = str(file_rel).replace("\\", "/")

        masked = mask_secret_value(item.get("Secret", ""))
        findings.append(
            FindingOutput(
                source="gitleaks",
                verification_status="verified",
                category="secret",
                severity="critical",
                title=f"Hardcoded secret detected ({rule_id})",
                file_path=file_rel,
                line_number=item.get("StartLine"),
                rule_id=rule_id,
                cwe_id="CWE-798",
                owasp_category="A07:2021 - Identification and Authentication Failures",
                explanation=f"{description} Hardcoded secrets in source code can be extracted from Git history even after deletion.",
                why_it_matters="Anyone with repository access or leaked logs can reuse this credential.",
                evidence=f"Masked secret token: {masked}",
                suggested_fix="Revoke/rotate the exposed credential immediately and load it via environment variables (.env / secrets manager).",
                suggested_test="Add a pre-commit or CI secret scan check to block commits containing credentials.",
                confidence=0.95,
            )
        )

    return findings, True, None
