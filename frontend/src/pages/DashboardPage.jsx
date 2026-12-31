import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  FolderGit2,
  GitPullRequest,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiClient } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { PageHeader } from "../components/ui/PageHeader.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

export function DashboardPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [githubConnected, setGithubConnected] = useState(false);

  useEffect(() => {
    Promise.all([
      apiClient.get("/github/status").catch(() => null),
      apiClient.get("/analyses/summary").catch(() => null),
    ]).then(([statusRes, summaryRes]) => {
      if (statusRes?.data?.data) {
        setGithubConnected(Boolean(statusRes.data.data.connected));
      }
      if (summaryRes?.data?.data) {
        setDashboard(summaryRes.data.data);
      }
    });
  }, []);

  const summary = dashboard?.summary || {};
  const trends = (dashboard?.trends || []).map((item) => ({
    ...item,
    label: `PR #${item.pr_number}`,
  }));
  const recentAnalyses = dashboard?.recentAnalyses || [];

  const severityData = [
    { name: "Critical", count: summary.critical_findings ?? 0 },
    { name: "High", count: summary.high_findings ?? 0 },
    { name: "Medium", count: summary.medium_findings ?? 0 },
    { name: "Low", count: summary.low_findings ?? 0 },
  ];

  const metrics = [
    {
      label: "Connected Repositories",
      value: String(summary.total_repositories ?? 0),
      icon: FolderGit2,
    },
    {
      label: "PRs Analyzed",
      value: String(summary.completed_analyses ?? 0),
      icon: GitPullRequest,
    },
    {
      label: "Total Findings",
      value: String(summary.total_findings ?? 0),
      sub: `${summary.critical_findings ?? 0} critical · ${summary.high_findings ?? 0} high`,
      icon: AlertTriangle,
    },
    {
      label: "Avg Security / Quality",
      value: `${summary.avg_security_score ?? "—"} / ${summary.avg_quality_score ?? "—"}`,
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name}`}
        description="Real-time repository health, severity distribution, and score trends from your analyses."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map(({ label, value, sub, icon: Icon }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">{label}</span>
              <Icon className="h-4 w-4 text-indigo-400" />
            </div>
            <p className="mt-3 text-2xl font-bold text-white">{value}</p>
            {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="text-sm font-semibold text-white">
            Security & Quality Score Trend
          </h2>
          {trends.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">
              Analyze at least one pull request to plot score trends.
            </p>
          ) : (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "0.75rem",
                    }}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="security_score"
                    name="Security"
                    stroke="#34d399"
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="quality_score"
                    name="Quality"
                    stroke="#818cf8"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="text-sm font-semibold text-white">
            Findings by Severity
          </h2>
          {(summary.total_findings ?? 0) === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">
              No findings recorded yet across completed analyses.
            </p>
          ) : (
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={severityData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "0.75rem",
                    }}
                  />
                  <Bar dataKey="count" name="Findings" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-white">
            Recent Pull Request Analyses
          </h2>
          <StatusBadge
            label={githubConnected ? "GitHub Connected" : "Connect GitHub Next"}
            variant={githubConnected ? "connected" : "queued"}
          />
        </div>

        {recentAnalyses.length === 0 ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-sm text-slate-300">
            <span>
              No analyses run yet. Connect GitHub, import a repository, and analyze a PR.
            </span>
            <Link
              to={githubConnected ? "/pull-requests" : "/settings"}
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
            >
              {githubConnected ? "Go to Pull Requests →" : "Connect GitHub →"}
            </Link>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Repository / PR</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Security</th>
                  <th className="py-2 pr-4">Quality</th>
                  <th className="py-2">Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {recentAnalyses.map((item) => (
                  <tr key={item.job_id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-white">
                        {item.repository_full_name} #{item.pr_number}
                      </p>
                      <p className="text-xs text-slate-400">{item.pr_title}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge label={item.status} variant={item.status} />
                    </td>
                    <td className="py-3 pr-4 text-slate-200">
                      {item.security_score ?? "—"}
                    </td>
                    <td className="py-3 pr-4 text-slate-200">
                      {item.quality_score ?? "—"}
                    </td>
                    <td className="py-3">
                      <Link
                        to={`/analyses?jobId=${item.job_id}`}
                        className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                      >
                        View →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 text-xs text-slate-400 flex items-start gap-3">
        <Sparkles className="h-4 w-4 text-indigo-400 shrink-0 mt-0.5" />
        <p>
          <span className="font-semibold text-slate-200">
            Transparent Score Calculation:
          </span>{" "}
          Both Security and Quality start at 100 per PR. Security, Secret, and Dependency findings deduct 25 (Critical), 15 (High), 8 (Medium), or 3 (Low) from Security Score. Bug, Logic, Performance, and Code Quality findings deduct 20 / 12 / 6 / 2 from Quality Score, clamped to 0–100.
        </p>
      </section>
    </div>
  );
}
