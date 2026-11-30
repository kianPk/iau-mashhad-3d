"use client";

import { useEffect, useMemo, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { buildings } from "@/lib/campusData";
import { useCampusStore } from "@/store/campusStore";
import type { Building } from "@/lib/types";

const CENTER: [number, number] = [59.515914, 36.358658];

function centroidOf(b: Building): [number, number] | null {
  // convert local meters back roughly using same origin
  const ORIGIN_LAT = 36.358658;
  const ORIGIN_LON = 59.515914;
  const M_PER_DEG_LAT = 111320.0;
  const M_PER_DEG_LON = 111320.0 * Math.cos((ORIGIN_LAT * Math.PI) / 180);
  if (!b.footprint?.length) return null;
  const x = b.footprint.reduce((s, p) => s + p[0], 0) / b.footprint.length;
  const z = b.footprint.reduce((s, p) => s + p[1], 0) / b.footprint.length;
  const lon = ORIGIN_LON + x / M_PER_DEG_LON;
  const lat = ORIGIN_LAT - z / M_PER_DEG_LAT;
  return [lon, lat];
}

export function CampusMap() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const selectedBuildingId = useCampusStore((s) => s.selectedBuildingId);
  const selectBuilding = useCampusStore((s) => s.selectBuilding);
  const cameraFocusKey = useCampusStore((s) => s.cameraFocusKey);

  const mains = useMemo(
    () => buildings.filter((b) => (b.priority ?? 0) >= 40),
    [],
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          satellite: {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            attribution: "Esri World Imagery · OSM buildings",
            maxzoom: 19,
          },
          buildings: {
            type: "geojson",
            data: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/campus/buildings.geojson`,
          },
        },
        layers: [
          {
            id: "satellite",
            type: "raster",
            source: "satellite",
            minzoom: 0,
            maxzoom: 22,
          },
          {
            id: "buildings-3d",
            type: "fill-extrusion",
            source: "buildings",
            minzoom: 14,
            paint: {
              "fill-extrusion-color": [
                "case",
                ["boolean", ["feature-state", "selected"], false],
                "#e0b43a",
                ["coalesce", ["get", "color"], "#7a858c"],
              ],
              "fill-extrusion-height": ["coalesce", ["get", "height"], 10],
              "fill-extrusion-base": ["coalesce", ["get", "base"], 0],
              "fill-extrusion-opacity": 0.92,
            },
          },
          {
            id: "buildings-outline",
            type: "line",
            source: "buildings",
            minzoom: 15,
            paint: {
              "line-color": "#102018",
              "line-width": 1.2,
              "line-opacity": 0.45,
            },
          },
        ],
      },
      center: CENTER,
      zoom: 16.6,
      pitch: 58,
      bearing: -18,
      maxPitch: 70,
      minZoom: 14.5,
      maxZoom: 19.5,
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-left");
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 140 }), "bottom-right");

    map.on("load", () => {
      // HTML labels for main faculties — IRANSans via CSS
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      for (const b of mains) {
        const c = centroidOf(b);
        if (!c) continue;
        const el = document.createElement("button");
        el.type = "button";
        el.className = "map-building-label";
        el.innerHTML = `<strong>${b.nameFa}</strong>${b.faculty ? `<span>${b.faculty}</span>` : ""}`;
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          selectBuilding(b.id);
          map.flyTo({ center: c, zoom: 17.4, pitch: 62, essential: true });
        });
        const marker = new maplibregl.Marker({ element: el, anchor: "bottom" })
          .setLngLat(c)
          .addTo(map);
        markersRef.current.push(marker);
      }
    });

    map.on("click", "buildings-3d", (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const id = String(f.properties?.id || "");
      if (!id) return;
      selectBuilding(id);
      const coords = (e.lngLat && [e.lngLat.lng, e.lngLat.lat]) as [number, number];
      map.flyTo({ center: coords, zoom: Math.max(map.getZoom(), 17.2), pitch: 62, essential: true });
      new maplibregl.Popup({ offset: 18, className: "map-popup", closeButton: true })
        .setLngLat(e.lngLat)
        .setHTML(`<div class="map-popup-inner"><strong>${f.properties?.nameFa || id}</strong></div>`)
        .addTo(map);
    });

    map.on("mouseenter", "buildings-3d", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "buildings-3d", () => {
      map.getCanvas().style.cursor = "";
    });

    mapRef.current = map;
    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [mains, selectBuilding]);

  // fly when selection/search changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedBuildingId) return;
    const b = buildings.find((x) => x.id === selectedBuildingId);
    if (!b) return;
    const c = centroidOf(b);
    if (!c) return;
    map.flyTo({ center: c, zoom: 17.5, pitch: 62, bearing: map.getBearing(), essential: true });
  }, [selectedBuildingId, cameraFocusKey]);

  return (
    <div className="campus-canvas maplibre-wrap">
      <div ref={containerRef} className="maplibre-root" />
      <div className="map-legend">
        <div>
          <b>نقشه واقعی:</b> ماهواره + حجم سه‌بعدی ساختمان‌های OSM پردیس قاسم‌آباد
        </div>
        <div>زوم کنید، بچرخانید، روی ساختمان بزنید یا جستجو کنید</div>
      </div>
    </div>
  );
}
