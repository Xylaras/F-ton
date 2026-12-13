import type { AlertRow } from "@/core/types";

export default function ViaBadge({ alert }: { alert: AlertRow }) {
  return alert.via === "MESH" ? (
    <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 font-mono text-base font-semibold text-cyan-300">
      MESH · {alert.hop_count} {alert.hop_count === 1 ? "salto" : "saltos"}
    </span>
  ) : (
    <span className="rounded-md bg-slate-700/60 px-2 py-0.5 font-mono text-base font-semibold text-slate-300">
      DIRETO
    </span>
  );
}
