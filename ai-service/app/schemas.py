from typing import Literal, Optional
from pydantic import BaseModel, Field


class ChangedFileInput(BaseModel):
    filename: str
    status: str = "modified"
    additions: int = 0
    deletions: int = 0
    patch: str = ""


class AnalyzeRequest(BaseModel):
    repository_full_name: str
    pr_number: int
    pr_title: str
    pr_author: str = "unknown"
    base_branch: str = "main"
    head_branch: str = "feature"
    files: list[ChangedFileInput] = Field(default_factory=list)


class FindingOutput(BaseModel):
    source: Literal["semgrep", "gitleaks", "npm_audit", "pip_audit", "eslint", "ai"]
    verification_status: Literal["verified", "potential"] = "potential"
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
    title: str
    file_path: str
    line_number: Optional[int] = None
    rule_id: Optional[str] = None
    cwe_id: Optional[str] = None
    owasp_category: Optional[str] = None
    explanation: str
    why_it_matters: Optional[str] = None
    evidence: Optional[str] = None
    suggested_fix: Optional[str] = None
    suggested_test: Optional[str] = None
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class AnalyzeResponse(BaseModel):
    pr_summary: str
    overall_summary: str
    findings: list[FindingOutput] = Field(default_factory=list)
    tools_executed: list[str] = Field(default_factory=list)
    tools_unavailable: list[str] = Field(default_factory=list)
