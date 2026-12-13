"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { DEFAULT_SIM, runSimulation, sweepAdoption, type SimParams, type SimResult } from "@/core";
import AdoptionChart from "@/components/sim/AdoptionChart";
import SimControls from "@/components/sim/SimControls";
import SimResultCard from "@/components/sim/SimResultCard";

const SimMap = dynamic(() => import("@/components/sim/SimMap"), {
  ssr: false,
  loading: () => <div className="h-[520px] animate-pulse rounded-2xl bg-slate-900" />,
});

const ADOPTIONS = [0.02, 0.05, 0.1, 0.2];
// Mesmo modelo da tabela do pitch (docs/TRILHA-B.md): DEFAULT_SIM, adoção 10%, semente fixa.
const PITCH: SimParams = { ...DEFAULT_SIM, seed: 42, adoption: 0.1 };
const SWEEP_RUNS = 10;

function simulate(params: SimParams) {
  return { result: runSimulation(params), sweep: sweepAdoption(params, ADOPTIONS, SWEEP_RUNS) };
}

export default function SimulacaoPage() {
  const [params, setParams] = useState<SimParams>(DEFAULT_SIM);
  const initial = useMemo(() => simulate(DEFAULT_SIM), []);
  const [result, setResult] = useState<SimResult>(initial.result);
  const [sweep, setSweep] = useState(initial.sweep);
  const [frameIndex, setFrameIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setFrameIndex((current) => Math.min(current + 1, result.frames.length - 1));
    }, 80);
    return () => window.clearInterval(timer);
  }, [playing, result.frames.length]);

  useEffect(() => {
    if (playing && frameIndex >= result.frames.length - 1) {
      const timer = window.setTimeout(() => setPlaying(false), 0);
      return () => window.clearTimeout(timer);
    }
  }, [frameIndex, playing, result.frames.length]);

  function execute(next = params) {
    const output = simulate(next);
    setResult(output.result);
    setSweep(output.sweep);
    setFrameIndex(0);
    setPlaying(true);
  }

  function togglePlay() {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (frameIndex >= result.frames.length - 1) setFrameIndex(0);
    setPlaying(true);
  }

  function loadPitch() {
    setParams(PITCH);
    execute(PITCH);
  }

  const frame = result.frames[Math.min(frameIndex, result.frames.length - 1)];
  const revealPath = result.deliveredAtSec !== null && frame.t >= result.deliveredAtSec ? result.path : null;

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-semibold uppercase tracking-[0.2em] text-cyan-300">Laboratório da malha</p>
          <h1 className="mt-1 text-4xl font-black text-white">Simulação de entrega do SOS</h1>
          <p className="mt-2 max-w-3xl text-slate-400">Veja o alerta saltar entre celulares até encontrar um aparelho com internet.</p>
        </div>
        <div className="flex flex-wrap gap-4 text-sm text-slate-300">
          <span><b className="text-white">●</b> vítima</span><span><b className="text-slate-400">●</b> sem pacote</span><span><b className="text-red-400">●</b> com pacote</span><span><b className="text-emerald-400">●</b> gateway</span>
        </div>
      </header>
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <SimControls params={params} playing={playing} canPlay={result.frames.length > 1} onChange={setParams} onRun={() => execute()} onTogglePlay={togglePlay} onPitch={loadPitch} />
        <div className="space-y-4">
          <SimMap frame={frame} center={params.center} path={revealPath} />
          <label className="block rounded-2xl border border-slate-800 bg-slate-900 px-5 py-3">
            <span className="mb-1 block text-sm font-semibold text-slate-300">Linha do tempo</span>
            <input
              className="w-full accent-cyan-400"
              type="range"
              min={0}
              max={result.frames.length - 1}
              step={1}
              value={Math.min(frameIndex, result.frames.length - 1)}
              aria-label="Tempo da simulação"
              onChange={(event) => {
                setPlaying(false);
                setFrameIndex(Number(event.target.value));
              }}
            />
          </label>
          <SimResultCard result={result} frameTime={frame.t} />
        </div>
      </div>
      <AdoptionChart points={sweep} />
      <p className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-400">
        Modelo simplificado — números ilustrativos. Pessoas caminham aleatoriamente, o Bluetooth tem alcance circular fixo e cada pacote usa no máximo 10 saltos. O resultado ilustra tendências, não prevê uma ocorrência real.
      </p>
    </div>
  );
}
