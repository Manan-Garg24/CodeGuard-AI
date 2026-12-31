import { useEffect, useState } from "react";

function App() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkBackendHealth = async () => {
      try {
        const response = await fetch("/api/health");
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data = await response.json();
        setHealth(data);
      } catch (err) {
        setError(err.message || "Unable to reach backend");
      } finally {
        setLoading(false);
      }
    };

    checkBackendHealth();
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <section className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900/80 p-8 shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-bold tracking-tight text-white">
            CodeGuard AI
          </h1>
          <span className="rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-300 border border-indigo-500/30">
            Phase 1 · Foundation
          </span>
        </div>

        <p className="mt-2 text-sm text-slate-400">
          AI-powered GitHub pull request review and code quality platform.
        </p>

        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Backend API Status
          </p>

          {loading && (
            <p className="mt-2 text-sm text-slate-300">
              Checking backend connection...
            </p>
          )}

          {!loading && error && (
            <div className="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
              Connection failed: {error}. Make sure the backend is running on port 5000.
            </div>
          )}

          {!loading && health && (
            <div className="mt-2 space-y-1 text-sm">
              <p className="font-medium text-emerald-400">
                Connected: {health.message}
              </p>
              <p className="text-xs text-slate-400">
                Service: {health.service} · Timestamp: {health.timestamp}
              </p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default App;
