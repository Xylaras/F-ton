"use client";

import { useEffect, useRef } from "react";
import { DomEvent, latLngBounds } from "leaflet";
import { Polygon, useMap } from "react-leaflet";
import { focarAviso, useAvisoEmFoco } from "@/lib/climaFoco";

/**
 * Camada do mapa do painel: desenha a área do aviso do INMET escolhido no cabeçalho,
 * enquadra o mapa nela e mostra uma etiqueta com botão de fechar.
 * Vai dentro do <MapContainer>.
 */
export default function AvisoLayer() {
  const aviso = useAvisoEmFoco();
  const map = useMap();
  const labelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aviso?.area) return;
    map.flyToBounds(latLngBounds(aviso.area.flat()), { padding: [60, 60], duration: 1 });
  }, [aviso, map]);

  // Cliques e rolagem na etiqueta não devem arrastar nem dar zoom no mapa.
  useEffect(() => {
    if (!labelRef.current) return;
    DomEvent.disableClickPropagation(labelRef.current);
    DomEvent.disableScrollPropagation(labelRef.current);
  }, [aviso]);

  if (!aviso) return null;

  return (
    <>
      {aviso.area && (
        <Polygon
          positions={aviso.area}
          pathOptions={{ color: aviso.cor, weight: 3, opacity: 0.95, fillColor: aviso.cor, fillOpacity: 0.18 }}
        />
      )}
      <div
        ref={labelRef}
        className="absolute inset-x-0 top-16 z-[1000] mx-auto flex w-fit max-w-[70%] items-center gap-3 rounded-xl border border-slate-600 bg-slate-950/90 px-4 py-2 text-base text-slate-100 shadow-xl"
      >
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: aviso.cor }} />
        <span className="truncate">
          <b>
            {aviso.tipo} · {aviso.severidade}
          </b>{" "}
          <span className="text-slate-400">— INMET{aviso.area ? "" : " (sem área informada)"}</span>
        </span>
        <button
          type="button"
          onClick={() => focarAviso(null)}
          aria-label="Fechar aviso no mapa"
          className="rounded px-2 text-lg leading-none text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          ×
        </button>
      </div>
    </>
  );
}
