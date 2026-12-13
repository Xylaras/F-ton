import type { AlertRow } from "@/core/types";
import { formatSeconds, formatTime } from "@/lib/alertFormat";

/** "Celular A 11:02:10 → Celular B 11:02:13 (+3,1 s) → … → Central 11:02:15", na vertical. */
export default function HopTimeline({ alert }: { alert: AlertRow }) {
  const receivedMs = Date.parse(alert.received_at);
  const steps = [
    ...alert.hops.map((h, i) => ({
      key: `${h.node}-${i}`,
      label: h.name || h.node,
      t: h.t,
      badge: i === 0 ? "V" : String(i),
      noGps: h.lat === null || h.lon === null,
      kind: i === 0 ? ("victim" as const) : ("hop" as const),
    })),
    { key: "central", label: "Central", t: receivedMs, badge: "★", noGps: false, kind: "central" as const },
  ];

  return (
    <ol className="flex flex-col">
      {steps.map((s, i) => {
        const prev = i > 0 ? steps[i - 1].t : null;
        const delta = prev !== null ? s.t - prev : null;
        const last = i === steps.length - 1;
        const badgeClass =
          s.kind === "victim"
            ? "bg-white text-slate-950"
            : s.kind === "central"
              ? "bg-emerald-500 text-slate-950"
              : "bg-cyan-400 text-slate-950";
        return (
          <li key={s.key} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-extrabold ${badgeClass}`}>
                {s.badge}
              </span>
              {!last && <span className="w-1 flex-1 bg-cyan-400/40" />}
            </div>
            <div className={`min-w-0 ${last ? "" : "pb-4"}`}>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="truncate text-xl font-semibold">{s.label}</span>
                {s.noGps && <span className="rounded bg-slate-700 px-1.5 text-base text-slate-300">sem GPS</span>}
              </div>
              <div className="font-mono text-lg text-slate-300">
                {formatTime(s.t)}
                {delta !== null && <span className="ml-2 text-cyan-300">(+{formatSeconds(delta)})</span>}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
