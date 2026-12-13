"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { LngLatBounds, type Map as MapLibreMap } from "maplibre-gl";
import {
  Layer,
  Map,
  Marker,
  NavigationControl,
  Source,
  type MapLayerMouseEvent,
  type MapRef,
} from "@vis.gl/react-maplibre";
import type { AlertRow } from "@/core/types";
import { TYPE_COLOR, TYPE_LABEL } from "@/lib/alertFormat";
import { focarAviso, limparFoco, useFocoClima } from "@/lib/climaFoco";
import { useTema, type Tema } from "@/lib/theme";

/**
 * Mapa 3D do painel: MapLibre + OpenFreeMap (grátis, sem chave), estilo escuro ou claro (tema),
 * prédios em 3D e câmera inclinada. A camada de avisos do INMET lê o mesmo
 * estado (`climaFoco`) que a trilha D publica no cabeçalho.
 */

/** Centro padrão: Praça da Sé (mesmo centro do simulador). */
const DEFAULT_VIEW = { longitude: -46.6333, latitude: -23.5505, zoom: 15.2, pitch: 0, bearing: 0 };
/** O 3D (prédios + câmera inclinada) só entra a partir deste zoom: um pouco mais perto que a vista inicial. */
const MIN_3D_ZOOM = 16;
const PITCH_3D = 55;
/** Zoom ao clicar numa pessoa: bem de perto (dentro da faixa do 3D). */
const FOCUS_ZOOM = 17.5;
const HOP_COLOR = "#22d3ee"; // cyan-400

interface Props {
  alerts: AlertRow[];
  selected: AlertRow | null;
  onSelect: (id: string) => void;
}

type Located<T> = T & { lat: number; lon: number };
function hasPos<T extends { lat: number | null; lon: number | null }>(p: T): p is Located<T> {
  return p.lat !== null && p.lon !== null;
}

/** Saltos com posição (pula nulos), mantendo o número do salto. */
function hopPoints(alert: AlertRow): { index: number; name: string; lon: number; lat: number }[] {
  return alert.hops.flatMap((h, index) => (hasPos(h) ? [{ index, name: h.name, lon: h.lon, lat: h.lat }] : []));
}

/** Círculo geográfico (raio em metros) como polígono GeoJSON. */
function circlePolygon(lon: number, lat: number, radiusM: number, steps = 64): GeoJSON.Feature<GeoJSON.Polygon> {
  const dLat = radiusM / 111_320;
  const dLon = radiusM / (111_320 * Math.cos((lat * Math.PI) / 180));
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    ring.push([lon + dLon * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } };
}

const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

type LabelTweak = { ids: string[]; color: string; size?: number };

/**
 * Estilo do mapa por tema (OpenFreeMap). `labelsBefore`: prédios entram acima das ruas
 * e abaixo dos nomes das ruas. Os rótulos são ajustados para ler no telão: o estilo escuro
 * traz os nomes quase pretos (rgb 80,78,78, tamanho 10).
 */
const MAP_THEMES: Record<Tema, {
  style: string;
  labelsBefore: string;
  buildings: [string, string, string];
  halo: string;
  /** Cor da linha da malha (ciano claro no escuro, ciano escuro no claro). */
  hop: string;
  hideLayers: string[];
  labels: LabelTweak[];
}> = {
  escuro: {
    style: "https://tiles.openfreemap.org/styles/dark",
    labelsBefore: "highway_name_other",
    buildings: ["#0f172a", "#1e293b", "#334155"],
    halo: "#050a14",
    hop: "#22d3ee",
    hideLayers: [],
    labels: [
      { ids: ["highway_name_other", "highway_name_motorway"], color: "#dbe4f0", size: 13 },
      {
        ids: ["place_other", "place_suburb", "place_village", "place_town", "place_city", "place_city_large", "place_state"],
        color: "#eef2f8",
      },
      { ids: ["water_name"], color: "#7dd3fc" },
    ],
  },
  claro: {
    // "liberty": o estilo claro mais detalhado (parques, água, pontos de interesse).
    style: "https://tiles.openfreemap.org/styles/liberty",
    labelsBefore: "road_one_way_arrow",
    buildings: ["#d5dde7", "#b9c6d4", "#94a3b8"],
    halo: "#ffffff",
    hop: "#0e7490",
    hideLayers: ["building-3d"], // o 3D do próprio estilo; usamos o nosso (com botão liga/desliga)
    labels: [
      { ids: ["highway-name-path", "highway-name-minor", "highway-name-major"], color: "#1c2e45", size: 13 },
      { ids: ["label_other", "label_village", "label_town", "label_city", "label_city_capital", "label_state"], color: "#0b1b2e" },
    ],
  },
};

function tuneLabels(map: MapLibreMap, tema: Tema) {
  const { labels, halo, hideLayers } = MAP_THEMES[tema];
  for (const id of hideLayers) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", "none");
  for (const { ids, color, size } of labels) {
    for (const id of ids) {
      if (!map.getLayer(id)) continue;
      map.setPaintProperty(id, "text-color", color);
      map.setPaintProperty(id, "text-halo-color", halo);
      map.setPaintProperty(id, "text-halo-width", 1.6);
      map.setPaintProperty(id, "text-halo-blur", 0.5);
      if (size) map.setLayoutProperty(id, "text-size", size);
    }
  }
}

export default function AlertMap({ alerts, selected, onSelect }: Props) {
  const mapRef = useRef<MapRef>(null);
  /** Pronto assim que o estilo é aplicado (o evento "load" espera todos os tiles e pode demorar muito). */
  const [ready, setReady] = useState(false);
  const [show3d, setShow3d] = useState(true);
  const tema = useTema();
  const mapTheme = MAP_THEMES[tema];
  /** Última câmera: ao trocar de tema o mapa é recriado e volta para onde estava. */
  const [view, setView] = useState(DEFAULT_VIEW);
  const [zoom, setZoom] = useState(DEFAULT_VIEW.zoom);
  const prevZoom = useRef(DEFAULT_VIEW.zoom);
  /** Inclinação da câmera para um zoom de destino (só com 3D ligado e de perto). */
  const pitchFor = (z: number) => (show3d && z >= MIN_3D_ZOOM ? PITCH_3D : 0);
  const foco = useFocoClima();
  const located = useMemo(() => alerts.filter(hasPos), [alerts]);
  const hops = useMemo(() => (selected ? hopPoints(selected) : []), [selected]);

  // ---------- zoom na pessoa selecionada; sem seleção, enquadra todos ----------
  /** Voa até a vítima (bem de perto); sem posição da vítima, enquadra os saltos conhecidos. */
  function zoomToAlert(alert: AlertRow) {
    const map = mapRef.current;
    if (!map) return;
    if (hasPos(alert)) {
      map.flyTo({ center: [alert.lon, alert.lat], zoom: FOCUS_ZOOM, pitch: pitchFor(FOCUS_ZOOM), duration: 1400, essential: true });
      return;
    }
    const pts = hopPoints(alert).map((h) => [h.lon, h.lat] as [number, number]);
    if (pts.length === 0) return;
    const b = pts.reduce((acc, p) => acc.extend(p), new LngLatBounds(pts[0], pts[0]));
    map.fitBounds(b, { padding: 120, maxZoom: FOCUS_ZOOM, duration: 1400 });
  }

  const fitKey = selected ? `sel:${selected.id}` : `all:${located.length}`;
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    if (selected) {
      zoomToAlert(selected);
      return;
    }
    if (located.length === 0) return;
    const pts = located.map((a) => [a.lon, a.lat] as [number, number]);
    const b = pts.reduce((acc, p) => acc.extend(p), new LngLatBounds(pts[0], pts[0]));
    const z = map.cameraForBounds(b, { padding: 120, maxZoom: 16.5 })?.zoom ?? 15;
    map.fitBounds(b, { padding: 120, maxZoom: 16.5, pitch: pitchFor(z), duration: 1400 });
    // Reenquadra só quando muda a seleção ou a quantidade de alertas com posição.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, ready]);

  // ---------- avisos do INMET (estado publicado pela trilha D) ----------
  const avisos = useMemo(() => (!foco ? [] : foco.modo === "um" ? [foco.aviso] : foco.avisos), [foco]);
  const avisosGeo = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: "FeatureCollection",
      // Mais graves por último = desenhados por cima.
      features: [...avisos]
        .filter((a) => a.area)
        .sort((a, b) => a.nivel - b.nivel)
        .map((a) => ({
          type: "Feature",
          id: a.id,
          properties: { id: a.id, cor: a.cor },
          geometry: {
            type: "Polygon",
            coordinates: (a.area ?? []).map((ring) => ring.map(([lat, lon]) => [lon, lat])),
          },
        })),
    }),
    [avisos],
  );

  // Câmera antes de abrir os avisos: ao fechar (globo de novo ou "×"), o mapa volta exatamente para ela.
  const cameraAnterior = useRef<{ center: [number, number]; zoom: number; pitch: number; bearing: number } | null>(null);
  const avisosAbertos = foco !== null;
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    if (avisosAbertos && !cameraAnterior.current) {
      // Só guarda ao abrir; trocar de um aviso para a visão geral mantém a vista original.
      const c = map.getCenter();
      cameraAnterior.current = { center: [c.lng, c.lat], zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
    } else if (!avisosAbertos && cameraAnterior.current) {
      map.flyTo({ ...cameraAnterior.current, duration: 1200 });
      cameraAnterior.current = null;
    }
  }, [avisosAbertos, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || avisosGeo.features.length === 0) return;
    const pts = avisosGeo.features.flatMap((f) => (f.geometry as GeoJSON.Polygon).coordinates.flat() as [number, number][]);
    const b = pts.reduce((acc, p) => acc.extend(p), new LngLatBounds(pts[0], pts[0]));
    map.fitBounds(b, { padding: 80, pitch: 0, duration: 1200 });
  }, [avisosGeo, ready]);

  const [pitch, setPitch] = useState(DEFAULT_VIEW.pitch);

  /** Ao fim de cada movimento: ao cruzar o limite de zoom, inclina ou endireita a câmera sozinho. */
  function handleMoveEnd() {
    const map = mapRef.current;
    if (!map) return;
    const z = map.getZoom();
    setZoom(z);
    setPitch(map.getPitch());
    const c = map.getCenter();
    setView({ longitude: c.lng, latitude: c.lat, zoom: z, pitch: map.getPitch(), bearing: map.getBearing() });
    const crossedIn = prevZoom.current < MIN_3D_ZOOM && z >= MIN_3D_ZOOM;
    const crossedOut = prevZoom.current >= MIN_3D_ZOOM && z < MIN_3D_ZOOM;
    prevZoom.current = z;
    if (show3d && crossedIn && map.getPitch() < 10) map.easeTo({ pitch: PITCH_3D, duration: 800 });
    if (crossedOut && map.getPitch() > 0) map.easeTo({ pitch: 0, duration: 800 });
  }

  function toggle3d() {
    const next = !show3d;
    setShow3d(next);
    const map = mapRef.current;
    if (!map) return;
    if (!next) map.easeTo({ pitch: 0, bearing: 0, duration: 800 });
    else if (map.getZoom() >= MIN_3D_ZOOM) map.easeTo({ pitch: PITCH_3D, duration: 800 });
  }

  function handleMapClick(e: MapLayerMouseEvent) {
    if (foco?.modo !== "todos") return;
    const id = e.features?.[0]?.properties?.id;
    const aviso = foco.avisos.find((a) => a.id === Number(id));
    if (aviso) focarAviso(aviso);
  }

  // ---------- camadas do alerta selecionado ----------
  const accuracy = useMemo<GeoJSON.FeatureCollection>(
    () =>
      selected && hasPos(selected) && selected.acc_m !== null && selected.acc_m > 0
        ? { type: "FeatureCollection", features: [circlePolygon(selected.lon, selected.lat, selected.acc_m)] }
        : EMPTY,
    [selected],
  );
  const hopLine = useMemo<GeoJSON.FeatureCollection>(
    () =>
      hops.length >= 2
        ? {
            type: "FeatureCollection",
            features: [
              { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: hops.map((h) => [h.lon, h.lat]) } },
            ],
          }
        : EMPTY,
    [hops],
  );
  const selColor = selected ? TYPE_COLOR[selected.type].hex : HOP_COLOR;

  return (
    <div className="relative h-full w-full" data-zoom={zoom.toFixed(1)} data-pitch={Math.round(pitch)} data-3d={show3d} data-ready={ready}>
      <Map
        ref={mapRef}
        key={tema}
        initialViewState={view}
        mapStyle={mapTheme.style}
        maxPitch={70}
        style={{ width: "100%", height: "100%" }}
        onStyleData={(e) => {
          tuneLabels(e.target, tema);
          setReady(true);
        }}
        onLoad={() => setReady(true)}
        interactiveLayerIds={foco?.modo === "todos" ? ["avisos-fill"] : []}
        onClick={handleMapClick}
        onMoveEnd={handleMoveEnd}
        cursor={foco?.modo === "todos" ? "pointer" : undefined}
      >
        <NavigationControl position="top-left" visualizePitch />

        {/* Prédios em 3D (altura real do OpenStreetMap), em tons de azul-noite. */}
        <Layer
          id="predios-3d"
          type="fill-extrusion"
          source="openmaptiles"
          source-layer="building"
          minzoom={MIN_3D_ZOOM}
          beforeId={mapTheme.labelsBefore}
          layout={{ visibility: show3d ? "visible" : "none" }}
          filter={["!=", ["get", "hide_3d"], true]}
          paint={{
            "fill-extrusion-color": [
              "interpolate",
              ["linear"],
              ["get", "render_height"],
              0, mapTheme.buildings[0],
              40, mapTheme.buildings[1],
              120, mapTheme.buildings[2],
            ],
            // Os prédios "crescem" do chão ao passar do zoom mínimo.
            "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], MIN_3D_ZOOM, 0, MIN_3D_ZOOM + 0.6, ["get", "render_height"]],
            "fill-extrusion-base": ["interpolate", ["linear"], ["zoom"], MIN_3D_ZOOM, 0, MIN_3D_ZOOM + 0.6, ["get", "render_min_height"]],
            "fill-extrusion-opacity": 0.85,
          }}
        />

        <Source id="avisos" type="geojson" data={avisosGeo}>
          <Layer
            id="avisos-fill"
            type="fill"
            paint={{ "fill-color": ["get", "cor"], "fill-opacity": foco?.modo === "um" ? 0.18 : 0.12 }}
          />
          <Layer
            id="avisos-line"
            type="line"
            paint={{ "line-color": ["get", "cor"], "line-width": foco?.modo === "um" ? 3 : 2, "line-opacity": 0.95 }}
          />
        </Source>

        <Source id="precisao" type="geojson" data={accuracy}>
          <Layer id="precisao-fill" type="fill" paint={{ "fill-color": selColor, "fill-opacity": 0.14 }} />
          <Layer
            id="precisao-line"
            type="line"
            paint={{ "line-color": selColor, "line-width": 2, "line-dasharray": [2, 2], "line-opacity": 0.9 }}
          />
        </Source>

        <Source id="saltos" type="geojson" data={hopLine}>
          {/* Brilho por baixo + traço tracejado por cima. */}
          <Layer
            id="saltos-brilho"
            type="line"
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{ "line-color": HOP_COLOR, "line-width": 14, "line-opacity": tema === "claro" ? 0.35 : 0.25, "line-blur": 6 }}
          />
          <Layer
            id="saltos-linha"
            type="line"
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{ "line-color": mapTheme.hop, "line-width": 5, "line-dasharray": [2, 1.5] }}
          />
        </Source>

        {/* Bolinhas numeradas dos celulares que repassaram (o salto 0 é a vítima). */}
        {selected &&
          hops
            .filter((h) => h.index > 0)
            .map((h) => (
              <Marker key={`${selected.id}-hop-${h.index}`} longitude={h.lon} latitude={h.lat} anchor="center">
                <div className="map-hop" title={h.name}>
                  {h.index}
                </div>
              </Marker>
            ))}

        {located.map((a) => {
          const isSel = a.id === selected?.id;
          return (
            <Marker
              key={a.id}
              longitude={a.lon}
              latitude={a.lat}
              anchor="center"
              style={{ zIndex: isSel ? 3 : 2 }}
              onClick={(e) => {
                e.originalEvent.stopPropagation();
                // Já selecionada: o efeito não roda de novo, então o zoom é refeito aqui.
                if (isSel) zoomToAlert(a);
                else onSelect(a.id);
              }}
            >
              <button
                type="button"
                title={`${TYPE_LABEL[a.type]}${a.hops[0]?.name ? ` · ${a.hops[0].name}` : ""}`}
                aria-label={`Selecionar emergência: ${TYPE_LABEL[a.type]}`}
                className={`map-alert ${isSel ? "is-selected" : ""} ${a.status === "PENDENTE" ? "is-pending" : ""} ${
                  a.status === "RESGATADO" ? "is-resolved" : ""
                }`}
                style={{ "--alert-color": TYPE_COLOR[a.type].hex } as React.CSSProperties}
              />
            </Marker>
          );
        })}
      </Map>

      {/* Liga/desliga o 3D (prédios + câmera inclinada). */}
      <button
        type="button"
        onClick={toggle3d}
        aria-pressed={show3d}
        title={show3d ? "Desativar prédios em 3D" : "Ativar prédios em 3D"}
        className={`absolute bottom-9 right-3 z-10 flex items-center gap-2 rounded-lg border px-3 py-1.5 text-base font-bold shadow-lg transition-colors ${
          show3d
            ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30"
            : "border-slate-600 bg-slate-900/90 text-slate-300 hover:bg-slate-800"
        }`}
      >
        3D {show3d ? "ligado" : "desligado"}
        {show3d && zoom < MIN_3D_ZOOM && <span className="text-sm font-normal text-slate-400">· aproxime</span>}
      </button>

      {foco && (
        <div className="absolute inset-x-0 top-16 z-10 mx-auto flex w-fit max-w-[70%] items-center gap-3 rounded-xl border border-slate-600 bg-slate-950/90 px-4 py-2 text-base text-slate-100 shadow-xl">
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
                — {avisosGeo.features.length} {avisosGeo.features.length === 1 ? "aviso em vigor" : "avisos em vigor"} agora
                (INMET) · clique numa área para focar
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
      )}
    </div>
  );
}
