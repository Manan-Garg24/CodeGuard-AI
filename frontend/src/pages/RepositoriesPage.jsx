import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FolderGit2, GitBranch, Lock, RefreshCw } from "lucide-react";
import { apiClient } from "../api/client.js";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { PageHeader } from "../components/ui/PageHeader.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

export function RepositoriesPage() {
  const [savedRepos, setSavedRepos] = useState([]);
  const [remoteRepos, setRemoteRepos] = useState([]);
  const [showPicker, setShowPicker] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [importingId, setImportingId] = useState(null);
  const [error, setError] = useState("");

  const loadSavedRepos = async () => {
    try {
      const res = await apiClient.get("/github/repositories");
      setSavedRepos(res.data.data.repositories);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSavedRepos();
  }, []);

  const handleFetchRemote = async () => {
    setError("");
    setSyncing(true);
    try {
      const res = await apiClient.get("/github/remote-repos");
      setRemoteRepos(res.data.data.repositories);
      setShowPicker(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleImportRepo = async (repo) => {
    setError("");
    setImportingId(repo.githubRepoId);
    try {
      await apiClient.post("/github/repositories", {
        githubRepoId: repo.githubRepoId,
        owner: repo.owner,
        name: repo.name,
        fullName: repo.fullName,
        defaultBranch: repo.defaultBranch,
        language: repo.language,
        isPrivate: repo.isPrivate,
      });
      await loadSavedRepos();
      setRemoteRepos((prev) =>
        prev.map((item) =>
          item.githubRepoId === repo.githubRepoId
            ? { ...item, imported: true }
            : item
        )
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setImportingId(null);
    }
  };

  const handleToggleActive = async (repo) => {
    setError("");
    try {
      const res = await apiClient.patch(`/github/repositories/${repo.id}`, {
        isActive: !repo.is_active,
      });
      const updated = res.data.data.repository;
      setSavedRepos((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Repositories"
        description="Import GitHub repositories and inspect their pull requests."
        action={
          <button
            type="button"
            disabled={syncing}
            onClick={handleFetchRemote}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Loading GitHub..." : "Import from GitHub"}
          </button>
        }
      />

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300 flex items-center justify-between gap-4">
          <span>{error}</span>
          <Link
            to="/settings"
            className="shrink-0 text-xs font-semibold underline hover:text-white"
          >
            Open Settings
          </Link>
        </div>
      )}

      {showPicker && (
        <section className="rounded-2xl border border-indigo-500/30 bg-slate-900/80 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              Your GitHub Repositories ({remoteRepos.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowPicker(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/70">
            {remoteRepos.map((repo) => (
              <div
                key={repo.githubRepoId}
                className="flex items-center justify-between gap-4 px-4 py-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-medium text-white">
                      {repo.fullName}
                    </p>
                    {repo.isPrivate && (
                      <Lock className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-slate-400">
                    {repo.language || "Unknown"} · Branch: {repo.defaultBranch}
                  </p>
                </div>

                {repo.imported ? (
                  <StatusBadge label="imported" variant="completed" />
                ) : (
                  <button
                    type="button"
                    disabled={importingId === repo.githubRepoId}
                    onClick={() => handleImportRepo(repo)}
                    className="shrink-0 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-60"
                  >
                    {importingId === repo.githubRepoId ? "Importing..." : "Select"}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading repositories...</p>
      ) : savedRepos.length === 0 ? (
        <EmptyState
          icon={FolderGit2}
          title="No repositories selected yet"
          description="Connect your GitHub account in Settings, then click 'Import from GitHub' to choose repositories to analyze."
          action={
            <Link
              to="/settings"
              className="inline-flex items-center rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              Go to GitHub Settings
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {savedRepos.map((repo) => (
            <div
              key={repo.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-white">
                      {repo.full_name}
                    </h3>
                    <p className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                      <GitBranch className="h-3.5 w-3.5" />
                      {repo.default_branch} · {repo.language || "Mixed"}
                    </p>
                  </div>
                  <StatusBadge
                    label={repo.is_active ? "active" : "paused"}
                    variant={repo.is_active ? "connected" : "pending"}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-800 pt-3">
                <button
                  type="button"
                  onClick={() => handleToggleActive(repo)}
                  className="text-xs font-medium text-slate-400 hover:text-white"
                >
                  {repo.is_active ? "Pause monitoring" : "Resume monitoring"}
                </button>
                <Link
                  to={`/pull-requests?repoId=${repo.id}`}
                  className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                >
                  View Pull Requests →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
