import type { AlertRow } from "@/core/types";
import { SEVERITY_BADGE, SEVERITY_LABEL, severityOf } from "@/lib/alertFormat";

/** Selo "3 · Risco de morte" / "2 · Grave" / "1 · Leve". Nível 3 pendente pisca. */
export default function SeverityBadge({ alert, size = "sm" }: { alert: AlertRow; size?: "sm" | "md" }) {
  const sev = severityOf(alert);
  const blink = sev === 3 && alert.status === "PENDENTE";
  return (
    <span
      className={`inline-flex items-center rounded-full font-bold ${
        size === "md" ? "px-3 py-1 text-base" : "px-2.5 py-0.5 text-sm"
      } ${SEVERITY_BADGE[sev]} ${blink ? "motion-safe:animate-pulse" : ""}`}
      title={`Nível de gravidade ${sev}`}
    >
      {sev} · {SEVERITY_LABEL[sev]}
    </span>
  );
}
