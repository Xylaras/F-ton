type Point = { adoption: number; deliveredRate: number; medianSec: number | null };

export default function AdoptionChart({ points }: { points: Point[] }) {
  const width = 560;
  const height = 220;
  const pad = 42;
  const x = (index: number) => pad + index * ((width - pad * 2) / Math.max(points.length - 1, 1));
  const y = (rate: number) => height - pad - rate * (height - pad * 2);
  const line = points.map((point, index) => `${x(index)},${y(point.deliveredRate)}`).join(" ");

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <div className="mb-3">
        <h2 className="text-xl font-bold text-white">Impacto da adoção</h2>
        <p className="text-sm text-slate-400">Taxa de entrega em 10 execuções por nível de adoção (mediana entre as entregas).</p>
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Gráfico de taxa de entrega por adoção" className="w-full">
        {[0, 0.5, 1].map((rate) => <line key={rate} x1={pad} x2={width - pad} y1={y(rate)} y2={y(rate)} stroke="#334155" strokeWidth="1" />)}
        <polyline points={line} fill="none" stroke="#22d3ee" strokeWidth="4" strokeLinejoin="round" />
        {points.map((point, index) => (
          <g key={point.adoption}>
            <circle cx={x(index)} cy={y(point.deliveredRate)} r="6" fill="#22d3ee" />
            <text x={x(index)} y={height - 15} textAnchor="middle" fill="#cbd5e1" fontSize="14">{point.adoption * 100}%</text>
            <text x={x(index)} y={y(point.deliveredRate) - 12} textAnchor="middle" fill="#f8fafc" fontSize="13">{Math.round(point.deliveredRate * 100)}%</text>
          </g>
        ))}
        <text x="12" y={y(1) + 5} fill="#94a3b8" fontSize="12">100%</text>
        <text x="18" y={y(0) + 5} fill="#94a3b8" fontSize="12">0%</text>
      </svg>
      <div className="grid grid-cols-2 gap-2 text-sm text-slate-300 sm:grid-cols-4">
        {points.map((point) => <p key={point.adoption}><strong className="text-cyan-300">{point.adoption * 100}%:</strong> mediana {point.medianSec === null ? "—" : `${Math.round(point.medianSec / 60)} min`}</p>)}
      </div>
    </section>
  );
}
