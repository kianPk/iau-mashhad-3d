"use client";

import { useMemo, useState } from "react";
import { searchCampus, type SearchHit } from "@/lib/search";
import { getBuilding, getInterior } from "@/lib/campusData";
import { polygonCentroid } from "@/lib/geo";
import { doorNodeForRoom, findPath, nearestEntrance } from "@/lib/campusGraph";
import { useCampusStore } from "@/store/campusStore";

export function SearchBar() {
  const query = useCampusStore((s) => s.query);
  const setQuery = useCampusStore((s) => s.setQuery);
  const selectBuilding = useCampusStore((s) => s.selectBuilding);
  const enterBuilding = useCampusStore((s) => s.enterBuilding);
  const focusWorld = useCampusStore((s) => s.focusWorld);
  const setTargetRoom = useCampusStore((s) => s.setTargetRoom);
  const [open, setOpen] = useState(false);

  const hits = useMemo(() => searchCampus(query, 10), [query]);

  const applyHit = (hit: SearchHit) => {
    if (hit.type === "building") {
      const c = polygonCentroid(hit.item.footprint);
      selectBuilding(hit.item.id);
      focusWorld([c[0], hit.item.height * 0.35, c[1]]);
      setQuery(hit.item.nameFa);
      setOpen(false);
      return;
    }
    if (hit.type === "poi") {
      selectBuilding(null);
      focusWorld([hit.item.position[0], 4, hit.item.position[1]]);
      setQuery(hit.item.nameFa);
      setOpen(false);
      return;
    }

    const room = hit.item;
    const building = getBuilding(room.buildingId);
    const interior = getInterior(room.buildingId);
    if (!building || !interior) return;

    enterBuilding(room.buildingId, room.id, room.floor);
    const door = doorNodeForRoom(interior, room.id);
    const start = nearestEntrance(interior, room.floor);
    if (door && start) {
      const path = findPath(interior, room.floor, start.id, door.id);
      setTargetRoom(room.id, path);
      focusWorld([door.position[0], 2, door.position[1]]);
    }
    setQuery(`${room.code} — ${room.nameFa}`);
    setOpen(false);
  };

  return (
    <div className="campus-search">
      <label className="sr-only" htmlFor="campus-q">
        جستجوی کلاس یا ساختمان
      </label>
      <input
        id="campus-q"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder="جستجو: کلاس م۲۰۴، کتابخانه، مهندسی…"
        autoComplete="off"
      />
      {open && hits.length > 0 && (
        <ul className="campus-search-list" role="listbox">
          {hits.map((hit) => {
            const key =
              hit.type === "building"
                ? `b-${hit.item.id}`
                : hit.type === "poi"
                  ? `p-${hit.item.id}`
                  : `r-${hit.item.id}`;
            const title =
              hit.type === "building"
                ? hit.item.nameFa
                : hit.type === "poi"
                  ? hit.item.nameFa
                  : `${hit.item.code} — ${hit.item.nameFa}`;
            const sub =
              hit.type === "building"
                ? "ساختمان"
                : hit.type === "poi"
                  ? "محوطه"
                  : `${getBuilding(hit.item.buildingId)?.nameFa || ""} · طبقه ${hit.item.floor + 1}`;
            return (
              <li key={key}>
                <button type="button" onClick={() => applyHit(hit)}>
                  <strong>{title}</strong>
                  <span>{sub}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
