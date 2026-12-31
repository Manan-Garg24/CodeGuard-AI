import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FileCode2, GitPullRequest, Play, RefreshCw } from "lucide-react";
import { apiClient } from "../api/client.js";
import { EmptyState } from "../components/ui/EmptyState.jsx";
import { PageHeader } from "../components/ui/PageHeader.jsx";
import { StatusBadge } from "../components/ui/StatusBadge.jsx";

export function PullRequestsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [repos, setRepos] = useState([]);
  const [selectedRepoId, setSelectedRepoId] = useState(
    searchParams.get("repoId") || ""
  );
  const [prState, setPrState] = useState("all");
  const [pulls, setPulls] = useState([]);
  const [selectedPrDetails, setSelectedPrDetails] = useState(null);
  const [loadingRepos, setLoadingRepos] = useState(true);
  const [loadingPrs, setLoadingPrs] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadRepos = async () => {
      try {
        const res = await apiClient.get("/github/repositories");
        const list = res.data.data.repositories;
        setRepos(list);
        if (!selectedRepoId && list.length > 0) {
          setSelectedRepoId(String(list[0].id));
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoadingRepos(false);
      }
    };
    loadRepos();
  }, []);

  const fetchPulls = async (repoId, state = prState) => {
    if (!repoId) return;
    setError("");
    setLoadingPrs(true);
    setSelectedPrDetails(null);
    try {
      const res = await apiClient.get(
        `/github/repositories/${repoId}/pulls?state=${state}`
      );
      setPulls(res.data.data.pullRequests);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingPrs(false);
    }
  };

  useEffect(() => {
    if (selectedRepoId) {
      setSearchParams({ repoId: selectedRepoId }, { replace: true });
      fetchPulls(selectedRepoId, prState);
    }
  }, [selectedRepoId, prState]);

  const handleInspectPr = async (prNumber) => {
    setError("");
    setLoadingDetails(true);
    try {
      const res = await apiClient.get(
        `/github/repositories/${selectedRepoId}/pulls/${prNumber}`
      );
      setSelectedPrDetails(res.data.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleAnalyzePr = async () => {
    if (!selectedPrDetails?.pullRequest) return;
    setError("");
    setAnalyzing(true);
    try {
      const res = await apiClient.post("/analyses/trigger", {
        repositoryId: Number(selectedRepoId),
        prNumber: selectedPrDetails.pullRequest.pr_number,
      });
      const jobId = res.data.data.job.id;
      navigate(`/analyses?jobId=${jobId}`);
    } catch (err) {
      setError(err.message);
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pull Requests"
        description="Sync pull requests, inspect diffs, and trigger AI + security analysis."
        action={
          selectedRepoId && (
            <button
              type="button"
              disabled={loadingPrs}
              onClick={() => fetchPulls(selectedRepoId, prState)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${loadingPrs ? "animate-spin" : ""}`}
              />
              Sync Pull Requests
            </button>
          )
        }
      />

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {!loadingRepos && repos.length === 0 ? (
        <EmptyState
          icon={GitPullRequest}
          title="No imported repositories"
          description="Import a repository first so CodeGuard AI can fetch its pull requests."
          action={
            <Link
              to="/repositories"
              className="inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Import a Repository
            </Link>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <select
              value={selectedRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              {repos.map((repo) => (
                <option key={repo.id} value={repo.id}>
                  {repo.full_name}
                </option>
              ))}
            </select>

            <select
              value={prState}
              onChange={(e) => setPrState(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All states</option>
              <option value="open">Open</option>
              <option value="closed">Closed / Merged</option>
            </select>
          </div>

          {loadingPrs ? (
            <p className="text-sm text-slate-400">Syncing pull requests...</p>
          ) : pulls.length === 0 ? (
            <EmptyState
              icon={GitPullRequest}
              title="No pull requests found"
              description="Try switching the state filter or creating a pull request in this repository."
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                {pulls.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => handleInspectPr(pr.pr_number)}
                    className={`w-full text-left rounded-2xl border p-4 transition-colors ${
                      selectedPrDetails?.pullRequest?.pr_number === pr.pr_number
                        ? "border-indigo-500/60 bg-indigo-500/10"
                        : "border-slate-800 bg-slate-900/70 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-white">
                          #{pr.pr_number} · {pr.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          by @{pr.author} · {pr.head_branch} → {pr.base_branch}
                        </p>
                      </div>
                      <StatusBadge
                        label={pr.state}
                        variant={
                          pr.state === "open"
                            ? "running"
                            : pr.state === "merged"
                              ? "completed"
                              : "pending"
                        }
                      />
                    </div>
                  </button>
                ))}
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                {loadingDetails ? (
                  <p className="text-sm text-slate-400">
                    Fetching changed files and diff...
                  </p>
                ) : !selectedPrDetails ? (
                  <div className="py-12 text-center text-sm text-slate-400">
                    Select a pull request on the left to inspect its changed files and run analysis.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                      <div>
                        <h2 className="text-base font-semibold text-white">
                          #{selectedPrDetails.pullRequest.pr_number} ·{" "}
                          {selectedPrDetails.pullRequest.title}
                        </h2>
                        <p className="mt-1 text-xs text-slate-400">
                          {selectedPrDetails.pullRequest.changed_files_count}{" "}
                          files changed ·{" "}
                          <span className="text-emerald-400">
                            +{selectedPrDetails.pullRequest.additions}
                          </span>{" "}
                          /{" "}
                          <span className="text-rose-400">
                            -{selectedPrDetails.pullRequest.deletions}
                          </span>
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={analyzing}
                        onClick={handleAnalyzePr}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
                      >
                        <Play className="h-3.5 w-3.5" />
                        {analyzing ? "Queueing..." : "Analyze PR"}
                      </button>
                    </div>

                    <div className="space-y-3 max-h-[28rem] overflow-y-auto pr-1">
                      {selectedPrDetails.files.map((file) => (
                        <div
                          key={file.filename}
                          className="rounded-xl border border-slate-800 bg-slate-950/80 overflow-hidden"
                        >
                          <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-3 py-2 text-xs">
                            <span className="flex items-center gap-1.5 truncate font-mono text-slate-200">
                              <FileCode2 className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                              {file.filename}
                            </span>
                            <span className="shrink-0 text-slate-400">
                              +{file.additions} / -{file.deletions}
                            </span>
                          </div>
                          {file.patch && (
                            <pre className="overflow-x-auto p-3 text-[11px] leading-relaxed text-slate-300 font-mono">
                              {file.patch}
                            </pre>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
