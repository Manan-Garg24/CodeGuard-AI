import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Download, FileSearch, RefreshCw } from "lucide-react";
import { apiClient } from "../api/client.js";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { PageHeader } from "../components/ui/PageHeader.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

const REPORT_TABS = [
  { id: "all", label: "All Findings" },
  { id: "security", label: "Security & Secrets" },
  { id: "bugs", label: "Bugs & Logic" },
  { id: "quality", label: "Quality & Performance" },
  { id: "tests", label: "Recommended Tests" },
];

function buildMarkdownReport(report) {
  const { job, review } = report;
  const lines = [
    `# CodeGuard AI Review Report — ${job.repository_full_name} PR #${job.pr_number}`,
    "",
    `**PR Title:** ${job.pr_title}`,
    `**Branch:** ${job.head_branch} -> ${job.base_branch}`,
    `**Security Score:** ${review.security_score} / 100`,
    `**Quality Score:** ${review.quality_score} / 100`,
    `**Findings:** ${review.total_findings} (Critical: ${review.critical_count}, High: ${review.high_count}, Medium: ${review.medium_count}, Low: ${review.low_count})`,
    "",
    "## PR Summary",
    review.pr_summary || "—",
    "",
    "## Overall Analysis Summary",
    review.overall_summary || "—",
    "",
    "## Findings",
  ];

  if (review.findings.length === 0) {
    lines.push("No findings detected by active scanners.");
  } else {
    for (const f of review.findings) {
      lines.push(
        `### [${f.severity.toUpperCase()}] ${f.title} (${f.source} · ${f.verification_status})`,
        `- **Location:** \`${f.file_path}${f.line_number ? `:${f.line_number}` : ""}\``,
        `- **Explanation:** ${f.explanation}`,
        f.suggested_fix ? `- **Suggested Fix:** ${f.suggested_fix}` : "",
        f.suggested_test ? `- **Recommended Test:** ${f.suggested_test}` : "",
        ""
      );
    }
  }

  return lines.filter((line) => line !== undefined).join("\n");
}

export function AnalysesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [jobs, setJobs] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(
    searchParams.get("jobId") || ""
  );
  const [report, setReport] = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [loading, setLoading] = useState(true);
  const [loadingReport, setLoadingReport] = useState(false);
  const [error, setError] = useState("");

  const loadJobs = async () => {
    try {
      const res = await apiClient.get("/analyses/jobs");
      const list = res.data.data.jobs;
      setJobs(list);
      if (!selectedJobId && list.length > 0) {
        setSelectedJobId(String(list[0].id));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadReport = async (jobId) => {
    if (!jobId) return;
    setLoadingReport(true);
    try {
      const res = await apiClient.get(`/analyses/jobs/${jobId}`);
      setReport(res.data.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingReport(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  useEffect(() => {
    if (selectedJobId) {
      setSearchParams({ jobId: selectedJobId }, { replace: true });
      loadReport(selectedJobId);
    }
  }, [selectedJobId]);

  useEffect(() => {
    const hasActiveJob = jobs.some((j) =>
      ["pending", "queued", "running"].includes(j.status)
    );
    if (!hasActiveJob) return undefined;

    const timer = setInterval(() => {
      loadJobs();
      if (selectedJobId) loadReport(selectedJobId);
    }, 3000);

    return () => clearInterval(timer);
  }, [jobs, selectedJobId]);

  const handleDownloadMarkdown = () => {
    if (!report?.review) return;
    const md = buildMarkdownReport(report);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `codeguard-pr-${report.job.pr_number}-report.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const findings = report?.review?.findings || [];
  const filteredFindings = findings.filter((f) => {
    if (activeTab === "security") {
      return ["security", "secret", "dependency"].includes(f.category);
    }
    if (activeTab === "bugs") {
      return ["bug", "logic"].includes(f.category);
    }
    if (activeTab === "quality") {
      return ["code_quality", "performance", "code_smell"].includes(f.category);
    }
    return true;
  });
  const recommendedTests = findings.filter((f) => Boolean(f.suggested_test));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analysis Jobs & Reports"
        description="Track asynchronous pull request analyses and export structured review reports."
        action={
          <button
            type="button"
            onClick={loadJobs}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        }
      />

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading analysis jobs...</p>
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={FileSearch}
          title="No analysis jobs yet"
          description="Open Pull Requests, select a PR, and click 'Analyze PR' to run the analysis pipeline."
          action={
            <Link
              to="/pull-requests"
              className="inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Browse Pull Requests
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-2 space-y-3">
            {jobs.map((job) => (
              <button
                key={job.id}
                type="button"
                onClick={() => setSelectedJobId(String(job.id))}
                className={`w-full text-left rounded-2xl border p-4 transition-colors ${
                  String(job.id) === String(selectedJobId)
                    ? "border-indigo-500/60 bg-indigo-500/10"
                    : "border-slate-800 bg-slate-900/70 hover:border-slate-700"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {job.repository_full_name} · PR #{job.pr_number}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-400">
                      {job.pr_title}
                    </p>
                  </div>
                  <StatusBadge label={job.status} variant={job.status} />
                </div>

                {job.status === "completed" && (
                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-300">
                    <span>Security: {job.security_score ?? "—"}</span>
                    <span>Quality: {job.quality_score ?? "—"}</span>
                    <span>Findings: {job.total_findings ?? 0}</span>
                  </div>
                )}
              </button>
            ))}
          </div>

          <div className="lg:col-span-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            {loadingReport && !report ? (
              <p className="text-sm text-slate-400">Loading report...</p>
            ) : !report ? (
              <p className="py-12 text-center text-sm text-slate-400">
                Select an analysis job on the left to inspect its report.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      Job #{report.job.id} · PR #{report.job.pr_number}
                    </h2>
                    <p className="text-xs text-slate-400">
                      {report.job.repository_full_name}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {report.review && (
                      <button
                        type="button"
                        onClick={handleDownloadMarkdown}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Export .md
                      </button>
                    )}
                    <StatusBadge
                      label={report.job.status}
                      variant={report.job.status}
                    />
                  </div>
                </div>

                {report.job.status === "failed" && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
                    {report.job.error_message}
                  </div>
                )}

                {report.review ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                        <p className="text-[11px] text-slate-400">Security</p>
                        <p className="mt-1 text-lg font-bold text-white">
                          {report.review.security_score}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                        <p className="text-[11px] text-slate-400">Quality</p>
                        <p className="mt-1 text-lg font-bold text-white">
                          {report.review.quality_score}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                        <p className="text-[11px] text-slate-400">
                          Critical / High
                        </p>
                        <p className="mt-1 text-lg font-bold text-white">
                          {report.review.critical_count} /{" "}
                          {report.review.high_count}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                        <p className="text-[11px] text-slate-400">
                          Medium / Low
                        </p>
                        <p className="mt-1 text-lg font-bold text-white">
                          {report.review.medium_count} /{" "}
                          {report.review.low_count}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2 text-sm">
                      <p className="font-semibold text-white">PR Summary</p>
                      <p className="text-slate-300">{report.review.pr_summary}</p>
                      <p className="pt-2 font-semibold text-white">
                        Analysis Summary
                      </p>
                      <p className="text-slate-300">
                        {report.review.overall_summary}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {REPORT_TABS.map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                            activeTab === tab.id
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-950 text-slate-400 hover:text-white border border-slate-800"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {activeTab === "tests" ? (
                      recommendedTests.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          No test case suggestions in this report yet.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {recommendedTests.map((item) => (
                            <div
                              key={item.id}
                              className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs space-y-1"
                            >
                              <p className="font-semibold text-white">
                                {item.title} ({item.file_path})
                              </p>
                              <p className="text-sky-300">
                                {item.suggested_test}
                              </p>
                            </div>
                          ))}
                        </div>
                      )
                    ) : filteredFindings.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        No findings in this category.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {filteredFindings.map((finding) => (
                          <div
                            key={finding.id}
                            className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-white">
                                {finding.title}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <StatusBadge
                                  label={finding.verification_status}
                                  variant={
                                    finding.verification_status === "verified"
                                      ? "connected"
                                      : "queued"
                                  }
                                />
                                <StatusBadge
                                  label={finding.severity}
                                  variant={finding.severity}
                                />
                              </div>
                            </div>
                            <p className="text-xs font-mono text-indigo-300">
                              {finding.file_path}
                              {finding.line_number
                                ? `:${finding.line_number}`
                                : ""}{" "}
                              · {finding.source}
                              {finding.cwe_id ? ` · ${finding.cwe_id}` : ""}
                            </p>
                            <p className="text-xs text-slate-300">
                              {finding.explanation}
                            </p>
                            {finding.evidence && (
                              <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-900 p-2 text-[11px] font-mono text-slate-300">
                                {finding.evidence}
                              </pre>
                            )}
                            {finding.suggested_fix && (
                              <p className="text-xs text-emerald-300">
                                <span className="font-semibold">Fix: </span>
                                {finding.suggested_fix}
                              </p>
                            )}
                            {finding.suggested_test && (
                              <p className="text-xs text-sky-300">
                                <span className="font-semibold">Test: </span>
                                {finding.suggested_test}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  report.job.status !== "failed" && (
                    <p className="text-sm text-slate-400">
                      Analysis is currently {report.job.status}...
                    </p>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
