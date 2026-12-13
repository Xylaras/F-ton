"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo } from "react";
import { latLngBounds, type LatLngTuple } from "leaflet";
import { Circle, CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { AlertRow } from "@/core/types";
import AvisoLayer from "@/components/clima/AvisoLayer";
import { TYPE_COLOR, TYPE_LABEL } from "@/lib/alertFormat";

/** Centro padrão: Praça da Sé (mesmo centro do simulador). */
const DEFAULT_CENTER: LatLngTuple = [-23.5505, -46.6333];
const DEFAULT_ZOOM = 14;
const HOP_COLOR = "#22d3ee"; // cyan-400

interface Props {
  alerts: AlertRow[];
  selected: AlertRow | null;
  onSelect: (id: string) => void;
}

function hasPos<T extends { lat: number | null; lon: number | null }>(p: T): p is T & { lat: number; lon: number } {
  return p.lat !== null && p.lon !== null;
}

/** Pontos dos saltos com posição conhecida (pula nulos), mantendo o número do salto. */
function hopPoints(alert: AlertRow): { index: number; name: string; pos: LatLngTuple }[] {
  return alert.hops.flatMap((h, index) => (hasPos(h) ? [{ index, name: h.name, pos: [h.lat, h.lon] as LatLngTuple }] : []));
}

/** Enquadra o alerta selecionado (vítima + saltos); sem seleção, enquadra todos. */
function FitView({ alerts, selected }: { alerts: AlertRow[]; selected: AlertRow | null }) {
  const map = useMap();
  const key = selected ? `sel:${selected.id}` : `all:${alerts.filter(hasPos).length}`;

  useEffect(() => {
    const points: LatLngTuple[] = [];
    if (selected) {
      if (hasPos(selected)) points.push([selected.lat, selected.lon]);
      for (const h of hopPoints(selected)) points.push(h.pos);
    } else {
      for (const a of alerts) if (hasPos(a)) points.push([a.lat, a.lon]);
    }
    if (points.length === 0) return;
    if (points.length === 1) {
      map.flyTo(points[0], 17, { duration: 0.8 });
    } else {
      map.flyToBounds(latLngBounds(points), { padding: [80, 80], maxZoom: 18, duration: 0.8 });
    }
    // Recentraliza só quando muda a seleção ou a quantidade de alertas com posição.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);

  return null;
}

function SelectedOverlay({ alert }: { alert: AlertRow }) {
  const color = TYPE_COLOR[alert.type].hex;
  const hops = hopPoints(alert);

  return (
    <>
      {hasPos(alert) && alert.acc_m !== null && alert.acc_m > 0 && (
        <Circle
          center={[alert.lat, alert.lon]}
          radius={alert.acc_m}
          pathOptions={{ color, weight: 2, opacity: 0.8, fillColor: color, fillOpacity: 0.12, dashArray: "4 6" }}
        />
      )}
      {hops.length >= 2 && (
        <Polyline
          positions={hops.map((h) => h.pos)}
          pathOptions={{ color: HOP_COLOR, weight: 5, opacity: 0.95, dashArray: "12 10" }}
        />
      )}
      {/* Bolinhas numeradas nos nós da malha (o salto 0 é a vítima, desenhada à parte). */}
      {hops
        .filter((h) => h.index > 0)
        .map((h) => (
          <CircleMarker
            key={`${alert.id}-hop-${h.index}`}
            center={h.pos}
            radius={13}
            pathOptions={{ color: "#020617", weight: 3, fillColor: HOP_COLOR, fillOpacity: 1 }}
          >
            {/* Leaflet aceita um tooltip por camada: o número fica fixo dentro da bolinha. */}
            <Tooltip permanent direction="center" className="hop-label">
              {h.index}
            </Tooltip>
          </CircleMarker>
        ))}
    </>
  );
}

export default function AlertMap({ alerts, selected, onSelect }: Props) {
  const located = useMemo(() => alerts.filter(hasPos), [alerts]);

  return (
    <MapContainer
      center={DEFAULT_CENTER}
      zoom={DEFAULT_ZOOM}
      className="h-full w-full"
      zoomControl
      attributionControl
      preferCanvas={false}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">colaboradores do OpenStreetMap</a>'
        className="tiles-dark"
        maxZoom={19}
      />

      {selected && <SelectedOverlay alert={selected} />}

      {located.map((a) => {
        const isSel = a.id === selected?.id;
        const color = TYPE_COLOR[a.type].hex;
        const resolved = a.status === "RESGATADO";
        return (
          <CircleMarker
            key={a.id}
            center={[a.lat, a.lon]}
            radius={isSel ? 22 : 12}
            pathOptions={{
              color: isSel ? "#ffffff" : "#020617",
              weight: isSel ? 4 : 2,
              fillColor: color,
              fillOpacity: resolved ? 0.35 : 0.95,
              className: a.status === "PENDENTE" ? "marker-pending" : undefined,
            }}
            eventHandlers={{ click: () => onSelect(a.id) }}
          >
            <Tooltip direction="top" offset={[0, isSel ? -22 : -12]}>
              {TYPE_LABEL[a.type]}
              {a.hops[0]?.name ? ` · ${a.hops[0].name}` : ""}
            </Tooltip>
          </CircleMarker>
        );
      })}

      <FitView alerts={alerts} selected={selected} />
      {/* Aviso do INMET escolhido no cabeçalho (trilha D). */}
      <AvisoLayer />
    </MapContainer>
  );
}
