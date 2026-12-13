"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useClima } from "@/hooks/useClima";
import type { AvisoInmet, ClimaEspacial, FonteStatus, NivelAviso } from "@/lib/clima";
import { focarAviso, mostrarTodos, useFocoClima } from "@/lib/climaFoco";

const NIVEL_CLASSE: Record<NivelAviso, string> = {
  1: "border-yellow-400/60 bg-yellow-400/15 text-yellow-200",
  2: "border-orange-400/60 bg-orange-400/15 text-orange-200",
  3: "border-red-500/70 bg-red-500/20 text-red-200",
};

const ESCALAS: Array<{ key: keyof Omit<ClimaEspacial, "observedAt">; nome: string; efeito: string }> = [
  { key: "r", nome: "R", efeito: "apagão de rádio" },
  { key: "s", nome: "S", efeito: "radiação solar" },
  { key: "g", nome: "G", efeito: "tempestade geomagnética" },
];

const num = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** "2026-12-13 08:35" → "13/12 08:35" */
function quando(valor: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})/.exec(valor);
  return m ? `${m[3]}/${m[2]} ${m[4]}` : valor;
}

function Fonte({ status }: { status: FonteStatus }) {
  if (status === "OK") return null;
  return (
    <span className="ml-2 text-xs font-normal text-slate-500">
      {status === "CACHE" ? "(último dado salvo)" : "(indisponível)"}
    </span>
  );
}

function Aviso({ aviso, onOpen }: { aviso: AvisoInmet; onOpen: (aviso: AvisoInmet) => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(aviso)}
        title={aviso.area ? "Ver a área no mapa" : "Aviso sem área informada pelo INMET"}
        className={`press block w-full rounded-lg border p-3 text-left hover:brightness-125 focus-visible:outline-2 focus-visible:outline-cyan-300 ${NIVEL_CLASSE[aviso.nivel]}`}
      >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <strong className="text-base">
          {aviso.tipo} · {aviso.severidade}
        </strong>
        <span className="text-xs opacity-80">
          {quando(aviso.inicio)} → {quando(aviso.fim)}
        </span>
      </div>
      <p className="mt-1 text-xs">
        {aviso.afetaLocal && <b className="mr-1 rounded bg-white/15 px-1">Atinge a região</b>}
        {aviso.futuro && <b className="mr-1 rounded bg-white/10 px-1">Previsto</b>}
        {aviso.estados.join(", ")}
      </p>
      {aviso.riscos && <p className="mt-1 text-xs text-slate-200">{aviso.riscos}</p>}
      {aviso.area && <p className="mt-1 text-xs font-semibold underline underline-offset-2 opacity-80">Ver no mapa</p>}
      </button>
    </li>
  );
}

export default function ClimaPanel() {
  const { data, error } = useClima();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  const foco = useFocoClima();
  const visaoGeralAtiva = foco?.modo === "todos";

  /** Visão geral: todos os avisos em vigor agora (não os previstos), com as emergências por cima. */
  function alternarVisaoGeral() {
    setOpen(false);
    if (visaoGeralAtiva) {
      focarAviso(null);
      return;
    }
    mostrarTodos((data?.avisos ?? []).filter((a) => !a.futuro));
    if (pathname !== "/") router.push("/");
  }

  function abrirNoMapa(aviso: AvisoInmet) {
    focarAviso(aviso);
    setOpen(false);
    if (pathname !== "/") router.push("/");
  }

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const avisos = data?.avisos ?? [];
  const locais = avisos.filter((a) => a.afetaLocal && !a.futuro);
  const pior = (lista: AvisoInmet[]) => lista.reduce<NivelAviso | 0>((max, a) => (a.nivel > max ? a.nivel : max), 0);
  const nivelResumo = pior(locais);
  const tempo = data?.tempo;
  const espaco = data?.espaco;

  return (
    <div ref={ref} className="relative flex items-center gap-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="press flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm font-semibold text-slate-200 hover:border-cyan-400/60 hover:bg-slate-800"
      >
        {!data ? (
          <span className="text-slate-400">{error ? "Clima indisponível" : "Clima…"}</span>
        ) : (
          <>
            {tempo && (
              <span>
                {num.format(tempo.temperatura)} °C · {tempo.descricao}
              </span>
            )}
            <span
              className={`rounded border px-1.5 py-0.5 text-xs ${
                nivelResumo ? NIVEL_CLASSE[nivelResumo] : "border-slate-600 text-slate-300"
              }`}
            >
              {locais.length
                ? `${locais.length} aviso${locais.length > 1 ? "s" : ""} em ${data.local.uf}`
                : `INMET: ${avisos.length} no Brasil`}
            </span>
          </>
        )}
      </button>
      <button
        type="button"
        onClick={alternarVisaoGeral}
        disabled={!data?.avisos}
        aria-pressed={visaoGeralAtiva}
        aria-label="Visão geral: todos os eventos em vigor no mapa"
        title={visaoGeralAtiva ? "Fechar visão geral" : "Visão geral: todos os eventos em vigor no mapa"}
        className={`press flex h-9 w-9 items-center justify-center rounded-lg border disabled:opacity-40 ${
          visaoGeralAtiva
            ? "border-cyan-400/70 bg-cyan-500/20 text-cyan-200"
            : "border-slate-700 bg-slate-800 text-slate-300 hover:border-cyan-400/60 hover:text-cyan-200"
        }`}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
        </svg>
      </button>

      {open && data && (
        <div
          role="dialog"
          aria-label="Condições climáticas em tempo real"
          className="fixed right-4 top-20 z-[2000] max-h-[calc(100vh-6rem)] w-[min(36rem,calc(100vw-2rem))] space-y-4 overflow-auto rounded-xl border border-slate-700 bg-slate-900 p-4 text-sm shadow-2xl"
        >
          <section>
            <h3 className="font-bold text-white">
              Tempo agora em {data.local.nome}
              <Fonte status={data.fontes.tempo} />
            </h3>
            {tempo ? (
              <p className="mt-1 text-slate-300">
                {num.format(tempo.temperatura)} °C, {tempo.descricao} · umidade {tempo.umidade}% · chuva{" "}
                {num.format(tempo.chuvaMm)} mm · vento {num.format(tempo.ventoKmh)} km/h (rajadas{" "}
                {num.format(tempo.rajadaKmh)} km/h)
              </p>
            ) : (
              <p className="mt-1 text-slate-500">Sem dados.</p>
            )}
          </section>

          <section>
            <h3 className="font-bold text-white">
              Clima espacial (NOAA)
              <Fonte status={data.fontes.espaco} />
            </h3>
            {espaco ? (
              <div className="mt-1 flex flex-wrap gap-2">
                {ESCALAS.map(({ key, nome, efeito }) => (
                  <span
                    key={key}
                    className={`rounded border px-2 py-1 ${
                      espaco[key] >= 3
                        ? NIVEL_CLASSE[3]
                        : espaco[key] >= 1
                          ? NIVEL_CLASSE[1]
                          : "border-slate-700 text-slate-300"
                    }`}
                  >
                    <b>
                      {nome}
                      {espaco[key]}
                    </b>{" "}
                    {efeito}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-slate-500">Sem dados.</p>
            )}
          </section>

          <section>
            <h3 className="font-bold text-white">
              Avisos meteorológicos oficiais (INMET)
              <Fonte status={data.fontes.avisos} />
            </h3>
            {data.avisos === null ? (
              <p className="mt-1 text-slate-500">Sem dados.</p>
            ) : avisos.length === 0 ? (
              <p className="mt-1 text-slate-400">Nenhum aviso ativo no Brasil.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {avisos.map((aviso) => (
                  <Aviso key={aviso.id} aviso={aviso} onOpen={abrirNoMapa} />
                ))}
              </ul>
            )}
          </section>

          <p className="text-xs text-slate-500">
            Fontes: Open-Meteo, NOAA SWPC e INMET. Atualiza a cada 5 minutos.
          </p>
        </div>
      )}
    </div>
  );
}
