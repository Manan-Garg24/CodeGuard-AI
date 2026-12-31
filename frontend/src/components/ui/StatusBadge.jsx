const VARIANT_STYLES = {
  completed: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  connected: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  running: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  queued: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  pending: "border-slate-600 bg-slate-800 text-slate-300",
  failed: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  critical: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  high: "border-orange-500/30 bg-orange-500/10 text-orange-300",
  medium: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  low: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  info: "border-slate-600 bg-slate-800 text-slate-300",
};

export function StatusBadge({ label, variant = "info" }) {
  const style = VARIANT_STYLES[variant.toLowerCase()] || VARIANT_STYLES.info;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${style}`}
    >
      {label}
    </span>
  );
}
