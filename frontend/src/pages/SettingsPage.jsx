import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { GitBranch, KeyRound, Link2Off } from "lucide-react";
import { apiClient } from "../api/client.js";
import { PageHeader } from "../components/ui/PageHeader.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

export function SettingsPage() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadStatus = async () => {
    try {
      const res = await apiClient.get("/github/status");
      setStatus(res.data.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const ghQuery = searchParams.get("github");
    if (ghQuery === "connected") {
      setMessage("GitHub account connected via OAuth.");
    } else if (ghQuery === "error") {
      setError(
        `GitHub OAuth failed (${searchParams.get("reason") || "unknown error"}).`
      );
    }
    loadStatus();
  }, [searchParams]);

  const handleOAuthConnect = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await apiClient.get("/github/oauth/url");
      window.location.href = res.data.data.url;
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const handleTokenConnect = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await apiClient.post("/github/connect-token", { token });
      setToken("");
      setMessage("GitHub account connected and token encrypted on server.");
      await loadStatus();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      await apiClient.delete("/github/disconnect");
      setMessage("GitHub account disconnected.");
      await loadStatus();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader
        title="Settings"
        description="Connect your GitHub account securely to import repositories and pull requests."
      />

      {message && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-white">
              <GitBranch className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                GitHub Connection
              </h2>
              <p className="text-xs text-slate-400">
                Access tokens are AES-256-GCM encrypted in PostgreSQL and never exposed to the browser.
              </p>
            </div>
          </div>
          {!loading && (
            <StatusBadge
              label={status?.connected ? "connected" : "disconnected"}
              variant={status?.connected ? "connected" : "pending"}
            />
          )}
        </div>

        {loading ? (
          <p className="mt-4 text-sm text-slate-400">Checking GitHub status...</p>
        ) : status?.connected && status.account ? (
          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              {status.account.avatar_url && (
                <img
                  src={status.account.avatar_url}
                  alt={status.account.username}
                  className="h-11 w-11 rounded-full border border-slate-700"
                />
              )}
              <div>
                <p className="text-sm font-semibold text-white">
                  @{status.account.username}
                </p>
                <p className="text-xs text-slate-400">
                  Scope: {status.account.token_scope || "github"} · Linked{" "}
                  {new Date(status.account.updated_at).toLocaleDateString()}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleDisconnect}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-60"
            >
              <Link2Off className="h-4 w-4" />
              Disconnect
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            <div>
              <button
                type="button"
                disabled={busy || !status?.oauthConfigured}
                onClick={handleOAuthConnect}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <GitBranch className="h-4 w-4" />
                Connect with GitHub OAuth
              </button>
              {!status?.oauthConfigured && (
                <p className="mt-2 text-xs text-slate-400">
                  OAuth requires <code>GITHUB_CLIENT_ID</code> and{" "}
                  <code>GITHUB_CLIENT_SECRET</code> in <code>backend/.env</code>.
                  You can connect immediately below using a Personal Access Token.
                </p>
              )}
            </div>

            <form
              onSubmit={handleTokenConnect}
              className="border-t border-slate-800 pt-5 space-y-3"
            >
              <label
                htmlFor="github-pat"
                className="flex items-center gap-2 text-sm font-medium text-slate-200"
              >
                <KeyRound className="h-4 w-4 text-indigo-400" />
                Connect with Personal Access Token (PAT)
              </label>
              <p className="text-xs text-slate-400">
                Create a GitHub token with <code>repo</code> (or read-only pull request) access. Your token is validated once, encrypted, and never sent back to the frontend.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  id="github-pat"
                  type="password"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="ghp_... or github_pat_..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-4 py-2.5 text-sm font-semibold text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-60"
                >
                  {busy ? "Connecting..." : "Save Token"}
                </button>
              </div>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
