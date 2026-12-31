import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, KeyRound, ShieldAlert, Sparkles, ShieldCheck } from "lucide-react";
import { apiClient } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

const HIGHLIGHTS = [
  {
    icon: ShieldAlert,
    title: "Static Analysis (Semgrep)",
    description:
      "Detects risky coding patterns, injection flaws, and OWASP categories deterministically.",
  },
  {
    icon: KeyRound,
    title: "Secret Detection (Gitleaks)",
    description:
      "Catches hardcoded API keys and tokens before they reach AI prompts or production.",
  },
  {
    icon: Sparkles,
    title: "AI Explanations & Fixes",
    description:
      "Structured Gemini reviews explain every finding in clear language with suggested tests.",
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const [health, setHealth] = useState(null);

  useEffect(() => {
    apiClient
      .get("/health")
      .then((res) => setHealth(res.data))
      .catch(() => setHealth({ database: "disconnected" }));
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 border border-indigo-500/40 text-indigo-300">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="font-bold tracking-tight text-white">
              CodeGuard AI
            </span>
          </div>

          <div className="flex items-center gap-3">
            {health && (
              <StatusBadge
                label={`API: ${health.database || "checking"}`}
                variant={health.database === "connected" ? "connected" : "failed"}
              />
            )}
            {user ? (
              <Link
                to="/dashboard"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 transition-colors"
              >
                Open Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 transition-colors"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
        <div className="max-w-3xl">
          <span className="inline-flex items-center rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            AI-Powered GitHub Pull Request Reviewer
          </span>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Catch bugs, secrets, and security issues before you merge.
          </h1>
          <p className="mt-4 text-lg text-slate-400">
            CodeGuard AI combines deterministic security scanners with structured
            AI explanations so every pull request comes with actionable fixes,
            quality scores, and test suggestions.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to={user ? "/dashboard" : "/register"}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              {user ? "Go to Dashboard" : "Create Free Account"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            {!user && (
              <Link
                to="/login"
                className="inline-flex items-center rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
              >
                Sign in to existing account
              </Link>
            )}
          </div>
        </div>

        <section className="mt-16 grid gap-6 md:grid-cols-3">
          {HIGHLIGHTS.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-white">
                {title}
              </h2>
              <p className="mt-2 text-sm text-slate-400">{description}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
