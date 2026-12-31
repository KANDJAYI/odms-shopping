"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LngLatBounds, Map as Engine, Marker, setWorkerUrl, type GeoJSONSource, type LayerSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Box, Loader2, LocateFixed, MapPinOff, Minus, Plus, Store } from "lucide-react";
import { vehicleOf } from "@/lib/delivery/couriers";
import { SHOP, type LngLat } from "@/lib/delivery/geo";
import { cn } from "@/lib/utils";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

export interface MapStop { id: string; at: LngLat; color: string; label: string; title: string; exact: boolean; alert?: boolean }
export interface MapCourier { id: string; at: LngLat; color: string; name: string; vehicle: string; heading?: number | null; stale?: boolean }
export interface MapRoute { id: string; color: string; points: LngLat[] }

/** Couleurs de la marque, posées sur le fond de carte sombre d'OpenFreeMap. */
function paint(map: Engine) {
  const { layers } = map.getStyle();
  for (const layer of layers as (LayerSpecification & { "source-layer"?: string })[]) {
    const source = layer["source-layer"] ?? "";
    if (layer.type === "background") map.setPaintProperty(layer.id, "background-color", "#0d1629");
    else if (layer.type === "fill") map.setPaintProperty(layer.id, "fill-color", source === "water" ? "#0a2a4d" : source === "building" ? "#1b2945" : "#10213a");
    else if (layer.type === "line" && source === "transportation") map.setPaintProperty(layer.id, "line-color", /motorway|major|primary|trunk/.test(layer.id) ? "#46608c" : "#2b3d5e");
    else if (layer.type === "symbol") {
      map.setPaintProperty(layer.id, "text-color", source === "place" ? "#d6e0f2" : "#8fa3c4");
      map.setPaintProperty(layer.id, "text-halo-color", "#0b1326");
      if (source === "place") map.setLayoutProperty(layer.id, "text-field", ["coalesce", ["get", "name:fr"], ["get", "name"]]);
    }
  }
  const label = layers.find((l) => l.type === "symbol")?.id;
  if (map.getSource("openmaptiles")) map.addLayer({
    id: "tours-3d", type: "fill-extrusion", source: "openmaptiles", "source-layer": "building", minzoom: 14,
    paint: { "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 4], 0, "#22345a", 30, "#3d5f9e"], "fill-extrusion-height": ["coalesce", ["get", "render_height"], 4], "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0], "fill-extrusion-opacity": 0.75 },
  }, label);
}

/** Un trait légèrement courbé : c'est l'ordre de passage, pas la route exacte. */
function arc(points: LngLat[]): LngLat[] {
  return points.slice(1).flatMap(([x2, y2], i) => {
    const [x1, y1] = points[i], cx = (x1 + x2) / 2 - (y2 - y1) * 0.16, cy = (y1 + y2) / 2 + (x2 - x1) * 0.16;
    return Array.from({ length: 25 }, (_, k): LngLat => { const t = k / 24, u = 1 - t; return [u * u * x1 + 2 * u * t * cx + t * t * x2, u * u * y1 + 2 * u * t * cy + t * t * y2]; });
  });
}

function Pin({ map, at, layer, glide, children }: { map: Engine; at: LngLat; layer: number; glide?: boolean; children: ReactNode }) {
  const [element] = useState(() => document.createElement("div"));
  const marker = useRef<Marker | null>(null);
  const first = useRef(at);
  const [lng, lat] = at;
  useEffect(() => {
    const m = new Marker({ element }).setLngLat(first.current).addTo(map);
    marker.current = m;
    return () => { m.remove(); marker.current = null; };
  }, [map, element]);
  useEffect(() => { element.style.zIndex = String(layer); }, [element, layer]);
  useEffect(() => {
    const m = marker.current;
    if (!m) return;
    const from = m.getLngLat(), begin = performance.now();
    if (!glide || matchMedia("(prefers-reduced-motion: reduce)").matches) { m.setLngLat([lng, lat]); return; }
    // Le livreur glisse d'une position à l'autre au lieu de sauter.
    let frame = requestAnimationFrame(function step(time) {
      const t = Math.min(1, Math.max(0, (time - begin) / 1600)), ease = t * (2 - t);
      m.setLngLat([from.lng + (lng - from.lng) * ease, from.lat + (lat - from.lat) * ease]);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [lng, lat, glide]);
  return createPortal(children, element);
}

export default function LiveMap({ stops = [], couriers = [], routes = [], selected, onSelect, onPick, showShop = true, fitKey = "", focus, className, children }: {
  stops?: MapStop[]; couriers?: MapCourier[]; routes?: MapRoute[];
  selected?: string | null; onSelect?: (id: string) => void;
  /** Mode « placer » : le prochain appui sur la carte donne une position. */
  onPick?: (at: LngLat) => void;
  showShop?: boolean;
  /** Changer cette clé recadre la carte sur tout ce qui est affiché. */
  fitKey?: string;
  /** Voler vers ce point. */
  focus?: LngLat | null;
  className?: string; children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<Engine | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [tilted, setTilted] = useState(true);
  const everything = useRef<LngLat[]>([]);
  useEffect(() => { everything.current = [...(showShop ? [SHOP] : []), ...stops.map((s) => s.at), ...couriers.map((c) => c.at)]; });

  useEffect(() => {
    if (!box.current) return;
    let engine: Engine;
    try {
      engine = new Engine({ container: box.current, style: "https://tiles.openfreemap.org/styles/dark", center: SHOP, zoom: 12, pitch: 52, bearing: -14, maxPitch: 70, attributionControl: { compact: true }, cooperativeGestures: matchMedia("(pointer: coarse)").matches,
        locale: { "CooperativeGesturesHandler.MobileHelpText": "Utilisez deux doigts pour bouger la carte", "CooperativeGesturesHandler.WindowsHelpText": "Ctrl + molette pour zoomer", "CooperativeGesturesHandler.MacHelpText": "⌘ + molette pour zoomer", "AttributionControl.ToggleAttribution": "Sources de la carte" } });
    } catch { // Appareil sans WebGL : les listes suffisent.
      const id = setTimeout(() => setState("failed"));
      return () => clearTimeout(id);
    }
    const late = setTimeout(() => setState((s) => (s === "loading" ? "failed" : s)), 20_000);
    engine.once("load", () => {
      paint(engine);
      engine.addSource("tournees", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      const round = { "line-cap": "round", "line-join": "round" } as const;
      engine.addLayer({ id: "halo", type: "line", source: "tournees", layout: round, paint: { "line-color": ["get", "color"], "line-width": 12, "line-blur": 10, "line-opacity": ["*", 0.5, ["get", "strength"]] } });
      engine.addLayer({ id: "trait", type: "line", source: "tournees", layout: round, paint: { "line-color": ["get", "color"], "line-width": 2.5, "line-opacity": ["*", 0.5, ["get", "strength"]] } });
      engine.addLayer({ id: "flux", type: "line", source: "tournees", paint: { "line-color": "#ffffff", "line-width": 2.5, "line-opacity": ["*", 0.9, ["get", "strength"]], "line-dasharray": [0, 4, 3] } });
      setMap(engine);
      setState("ready");
    });
    const resize = new ResizeObserver(() => engine.resize());
    resize.observe(box.current);
    return () => { clearTimeout(late); resize.disconnect(); setMap(null); engine.remove(); };
  }, []);

  // Tournées : trait lumineux, et un flux qui avance dans le sens du trajet.
  useEffect(() => {
    const source = map?.getSource("tournees") as GeoJSONSource | undefined;
    source?.setData({ type: "FeatureCollection", features: routes.filter((r) => r.points.length > 1).map((r) => ({ type: "Feature", properties: { color: r.color, strength: 1 }, geometry: { type: "LineString", coordinates: arc(r.points) } })) });
  }, [map, routes]);
  const moving = routes.some((r) => r.points.length > 1);
  useEffect(() => {
    if (!map || !moving || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const frames = [[0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0], [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5]];
    let i = 0;
    const id = setInterval(() => { if (!document.hidden) map.setPaintProperty("flux", "line-dasharray", frames[i++ % frames.length]); }, 90);
    return () => clearInterval(id);
  }, [map, moving]);

  const fit = (engine: Engine, duration = 1200) => {
    const points = everything.current;
    if (!points.length) return;
    const bounds = points.reduce((b, p) => b.extend(p), new LngLatBounds(points[0], points[0]));
    engine.fitBounds(bounds, { padding: { top: 70, bottom: 60, left: 50, right: 60 }, maxZoom: 14.5, duration, pitch: engine.getPitch(), bearing: engine.getBearing() });
  };
  useEffect(() => { if (map) fit(map); }, [map, fitKey]);
  const [lng, lat] = focus ?? [];
  useEffect(() => { if (map && lng !== undefined && lat !== undefined) map.flyTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 15), duration: 1400 }); }, [map, lng, lat]);
  useEffect(() => {
    if (!map || !onPick) return;
    const pick = (e: { lngLat: { lng: number; lat: number } }) => onPick([e.lngLat.lng, e.lngLat.lat]);
    map.on("click", pick);
    map.getCanvas().style.cursor = "crosshair";
    return () => { map.off("click", pick); map.getCanvas().style.cursor = ""; };
  }, [map, onPick]);

  const button = "grid size-9 place-items-center text-[#dfe6f2] transition-colors hover:bg-white/14 hover:text-white";
  return (
    <div className={cn("relative isolate overflow-hidden bg-[#0d1629]", className)}>
      <div ref={box} className="size-full [&_.maplibregl-ctrl-attrib]:bg-[#0b1326]/80! [&_.maplibregl-ctrl-attrib]:text-[10px] [&_.maplibregl-ctrl-attrib-inner]:text-[#a9b6cc]! [&_.maplibregl-ctrl-attrib-button]:invert [&_.maplibregl-ctrl-attrib_a]:text-[#a9b6cc]!" role="region" aria-label="Carte des livraisons" />
      {map && (
        <>
          {showShop && <Pin map={map} at={SHOP} layer={1}><span title="Votre boutique" className="grid size-9 place-items-center rounded-xl border-2 border-white bg-green-deep text-white shadow-lg shadow-black/50"><Store size={17} aria-hidden /><span className="sr-only">Boutique</span></span></Pin>}
          {stops.map((s) => {
            const on = selected === s.id;
            return (
              <Pin key={s.id} map={map} at={s.at} layer={on ? 5 : 2}>
                <button type="button" onClick={() => onSelect?.(s.id)} aria-label={s.title} title={s.title} aria-pressed={on} className={cn("group/pin relative block -translate-y-1/2 outline-none", !onSelect && "pointer-events-none")}>
                  {s.alert && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-[#ff6b6b]/70 motion-reduce:hidden" />}
                  <span style={{ backgroundColor: s.alert ? "#ff6b6b" : s.color }} className={cn("relative grid size-7 -rotate-45 place-items-center rounded-full rounded-bl-none border-2 text-[#0b1326] shadow-lg shadow-black/50 transition-transform group-hover/pin:scale-115 group-focus-visible/pin:ring-3 group-focus-visible/pin:ring-white", s.exact ? "border-white" : "border-white/45 border-dashed", on && "scale-130 ring-4 ring-white/35")}>
                    <span className="rotate-45 text-[11px] font-extrabold tabular-nums">{s.label}</span>
                  </span>
                </button>
              </Pin>
            );
          })}
          {couriers.map((c) => {
            const { icon: Icon } = vehicleOf(c.vehicle);
            return (
              <Pin key={c.id} map={map} at={c.at} layer={6} glide>
                <button type="button" onClick={() => onSelect?.(c.id)} aria-label={`Livreur ${c.name}`} title={c.name} className={cn("relative grid size-11 place-items-center outline-none", !onSelect && "pointer-events-none")}>
                  {!c.stale && <span aria-hidden style={{ backgroundColor: c.color }} className="absolute inset-0 animate-ping rounded-full opacity-45 [animation-duration:2s] motion-reduce:hidden" />}
                  {c.heading != null && !c.stale && <span aria-hidden style={{ transform: `rotate(${c.heading}deg)` }} className="absolute -inset-1.5 transition-transform duration-700"><span style={{ borderBottomColor: c.color }} className="absolute left-1/2 top-0 -translate-x-1/2 border-x-6 border-b-8 border-x-transparent" /></span>}
                  <span style={{ backgroundColor: c.stale ? "#94a3b8" : c.color }} className={cn("relative grid size-10 place-items-center rounded-full border-[3px] border-white text-[#0b1326] shadow-xl shadow-black/60", selected === c.id && "ring-4 ring-white/40")}><Icon size={19} aria-hidden /></span>
                  <span className="absolute left-1/2 top-full mt-0.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#0b1326]/90 px-1.5 py-0.5 text-[10px] font-bold text-white">{c.name}</span>
                </button>
              </Pin>
            );
          })}
          <div className="absolute right-2.5 top-2.5 z-10 overflow-hidden rounded-xl border border-white/12 bg-[#0b1326]/85 shadow-lg backdrop-blur-md">
            <button type="button" className={button} aria-label="Zoomer" title="Zoomer" onClick={() => map.zoomIn()}><Plus size={16} aria-hidden /></button>
            <button type="button" className={button} aria-label="Dézoomer" title="Dézoomer" onClick={() => map.zoomOut()}><Minus size={16} aria-hidden /></button>
            <button type="button" className={cn(button, tilted && "bg-white/14 text-white")} aria-pressed={tilted} aria-label="Vue en 3D" title={tilted ? "Passer à plat" : "Passer en 3D"} onClick={() => { map.easeTo(tilted ? { pitch: 0, bearing: 0 } : { pitch: 52, bearing: -14 }); setTilted(!tilted); }}><Box size={16} aria-hidden /></button>
            <button type="button" className={button} aria-label="Tout voir" title="Tout voir" onClick={() => fit(map)}><LocateFixed size={16} aria-hidden /></button>
          </div>
        </>
      )}
      {state === "loading" && <div className="absolute inset-0 grid bg-[#0d1629] place-items-center text-[#a9b6cc]"><Loader2 size={26} className="animate-spin" aria-label="Chargement de la carte" /></div>}
      {state === "failed" && <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 bg-[#0d1629] p-6 text-center text-xs text-[#a9b6cc]"><MapPinOff size={26} aria-hidden /><p>La carte ne s&apos;affiche pas sur cet appareil ou avec cette connexion.</p></div>}
      {children}
    </div>
  );
}
