"use client";

import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip } from "react-leaflet";
import type { SimFrame } from "@/core";

type Position = { lat: number; lon: number };

export default function SimMap({ frame, center, path }: { frame: SimFrame; center: Position; path: Position[] | null }) {
  return (
    <div className="h-[520px] overflow-hidden rounded-2xl border border-slate-700 bg-slate-900">
      <MapContainer center={[center.lat, center.lon]} zoom={16} scrollWheelZoom className="h-full w-full" preferCanvas>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {path && <Polyline positions={path.map(({ lat, lon }) => [lat, lon])} pathOptions={{ color: "#22d3ee", weight: 4, dashArray: "8 6" }} />}
        {frame.nodes.map((node) => {
          const color = node.isVictim ? "#f8fafc" : node.isGateway ? "#22c55e" : node.hasPacket ? "#ef4444" : "#64748b";
          return (
            <CircleMarker key={node.id} center={[node.lat, node.lon]} radius={node.isVictim || node.isGateway ? 7 : 3.5} pathOptions={{ color, fillColor: color, fillOpacity: 0.9, weight: 1 }}>
              {(node.isVictim || node.isGateway) && <Tooltip>{node.isVictim ? "Vítima" : "Gateway"}</Tooltip>}
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
