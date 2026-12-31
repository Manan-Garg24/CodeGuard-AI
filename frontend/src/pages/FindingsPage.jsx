import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { apiClient } from "../api/client.js";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { PageHeader } from "../components/ui/PageHeader.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

export function FindingsPage() {
  const [findings, setFindings] = useState([]);
  const [severity, setSeverity] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadFindings = async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        if (severity) params.set("severity", severity);
        if (category) params.set("category", category);
        const query = params.toString() ? `?${params.toString()}` : "";
        const res = await apiClient.get(`/analyses/findings${query}`);
        setFindings(res.data.data.findings);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    loadFindings();
  }, [severity, category]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Findings"
        description="Search and filter security vulnerabilities, secrets, bugs, and AI-explained code quality findings."
      />

      <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
          <option value="info">Info</option>
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All categories</option>
          <option value="security">Security</option>
          <option value="secret">Secret</option>
          <option value="bug">Bug</option>
          <option value="code_quality">Code Quality</option>
          <option value="performance">Performance</option>
          <option value="dependency">Dependency</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading findings...</p>
      ) : findings.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No findings match your filters"
          description="Findings from Semgrep, Gitleaks, dependency checks, and Gemini AI reviews will appear here after analyzing pull requests."
        />
      ) : (
        <div className="space-y-3">
          {findings.map((finding) => (
            <div
              key={finding.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">
                  {finding.title}
                </h3>
                <div className="flex items-center gap-2">
                  <StatusBadge label={finding.source} variant="info" />
                  <StatusBadge
                    label={finding.severity}
                    variant={finding.severity}
                  />
                </div>
              </div>
              <p className="text-xs font-mono text-indigo-300">
                {finding.repository_full_name} · PR #{finding.pr_number} ·{" "}
                {finding.file_path}
                {finding.line_number ? `:${finding.line_number}` : ""}
              </p>
              <p className="text-sm text-slate-300">{finding.explanation}</p>
              {finding.suggested_fix && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300">
                  <span className="font-semibold text-emerald-300">
                    Suggested fix:{" "}
                  </span>
                  {finding.suggested_fix}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
