"use client";

import { useEffect, useRef } from "react";
import { DomEvent, latLngBounds } from "leaflet";
import { Pane, Polygon, Tooltip, useMap } from "react-leaflet";
import type { AvisoInmet } from "@/lib/clima";
import { focarAviso, limparFoco, useFocoClima } from "@/lib/climaFoco";

/**
 * Camada do mapa do painel: desenha a área do aviso do INMET escolhido no cabeçalho,
 * ou todos os avisos em vigor (visão geral), e enquadra o mapa neles.
 * Vai dentro do <MapContainer>.
 */
export default function AvisoLayer() {
  const foco = useFocoClima();
  const map = useMap();
  const labelRef = useRef<HTMLDivElement>(null);

  const avisos: AvisoInmet[] = !foco ? [] : foco.modo === "um" ? [foco.aviso] : foco.avisos;
  const comArea = avisos.filter((a) => a.area);

  useEffect(() => {
    if (!foco) return;
    const pontos = (foco.modo === "um" ? [foco.aviso] : foco.avisos).flatMap((a) => a.area?.flat() ?? []);
    if (pontos.length === 0) return;
    map.flyToBounds(latLngBounds(pontos), { padding: [60, 60], duration: 1 });
  }, [foco, map]);

  // Cliques e rolagem na etiqueta não devem arrastar nem dar zoom no mapa.
  useEffect(() => {
    if (!labelRef.current) return;
    DomEvent.disableClickPropagation(labelRef.current);
    DomEvent.disableScrollPropagation(labelRef.current);
  }, [foco]);

  if (!foco) return null;

  // Na visão geral, os mais graves por cima.
  const ordenados = [...comArea].sort((a, b) => a.nivel - b.nivel);

  return (
    <>
      {/* Pane abaixo do overlayPane (400): as áreas ficam por baixo dos marcadores das emergências. */}
      <Pane name="avisos-inmet" style={{ zIndex: 350 }}>
      {ordenados.map((aviso) =>
        aviso.area ? (
          <Polygon
            key={aviso.id}
            positions={aviso.area}
            pathOptions={{
              color: aviso.cor,
              weight: foco.modo === "um" ? 3 : 2,
              opacity: 0.95,
              fillColor: aviso.cor,
              fillOpacity: foco.modo === "um" ? 0.18 : 0.12,
            }}
            eventHandlers={foco.modo === "todos" ? { click: () => focarAviso(aviso) } : undefined}
          >
            {foco.modo === "todos" && (
              <Tooltip sticky>
                {aviso.tipo} · {aviso.severidade} — clique para focar
              </Tooltip>
            )}
          </Polygon>
        ) : null,
      )}
      </Pane>
      <div
        ref={labelRef}
        className="absolute inset-x-0 top-16 z-[1000] mx-auto flex w-fit max-w-[70%] items-center gap-3 rounded-xl border border-slate-600 bg-slate-950/90 px-4 py-2 text-base text-slate-100 shadow-xl"
      >
        {foco.modo === "um" ? (
          <>
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: foco.aviso.cor }} />
            <span className="truncate">
              <b>
                {foco.aviso.tipo} · {foco.aviso.severidade}
              </b>{" "}
              <span className="text-slate-400">— INMET{foco.aviso.area ? "" : " (sem área informada)"}</span>
            </span>
          </>
        ) : (
          <span className="truncate">
            <b>Visão geral</b>{" "}
            <span className="text-slate-400">
              — {comArea.length} {comArea.length === 1 ? "aviso em vigor" : "avisos em vigor"} agora (INMET)
            </span>
          </span>
        )}
        <button
          type="button"
          onClick={limparFoco}
          aria-label="Fechar avisos no mapa"
          className="rounded px-2 text-lg leading-none text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          ×
        </button>
      </div>
    </>
  );
}
