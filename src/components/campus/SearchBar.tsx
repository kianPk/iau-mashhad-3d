"use client";

import { useEffect, useMemo, useState } from "react";
import { searchCampus, type SearchHit } from "@/lib/search";
import { getBuilding, getInterior } from "@/lib/campusData";
import { doorNodeForRoom, findPath, nearestEntrance } from "@/lib/campusGraph";
import { buildingEntrance, findOutdoorPath } from "@/lib/outdoorNav";
import { useCampusStore } from "@/store/campusStore";
import { LoginMenu } from "./LoginMenu";

export function SearchBar() {
  const query = useCampusStore((s) => s.query);
  const setQuery = useCampusStore((s) => s.setQuery);
  const selectBuilding = useCampusStore((s) => s.selectBuilding);
  const enterBuilding = useCampusStore((s) => s.enterBuilding);
  const focusWorld = useCampusStore((s) => s.focusWorld);
  const setTargetRoom = useCampusStore((s) => s.setTargetRoom);
  const setOutdoorPath = useCampusStore((s) => s.setOutdoorPath);
  const setNavGoal = useCampusStore((s) => s.setNavGoal);
  const userLocal = useCampusStore((s) => s.userLocal);
  const mode = useCampusStore((s) => s.mode);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setReady(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const hits = useMemo(() => searchCampus(query, 10), [query]);

  const applyHit = (hit: SearchHit) => {
    if (hit.type === "building") {
      selectBuilding(hit.item.id, { openPanel: !userLocal });
      const ent = buildingEntrance(hit.item.id);
      if (userLocal && ent) {
        setNavGoal({
          kind: "building",
          buildingId: hit.item.id,
          name: hit.item.nameFa,
          outdoorDest: ent,
        });
        setOutdoorPath(findOutdoorPath(userLocal, ent));
        focusWorld([userLocal[0], 3.2, userLocal[1]]);
      } else if (ent) {
        setNavGoal(null);
        setOutdoorPath([]);
        focusWorld([ent[0], 4, ent[1]]);
      }
      setQuery(hit.item.nameFa);
      setOpen(false);
      return;
    }
    if (hit.type === "poi") {
      selectBuilding(null);
      const dest: [number, number] = [hit.item.position[0], hit.item.position[1]];
      if (userLocal) {
        setNavGoal({ kind: "poi", name: hit.item.nameFa, outdoorDest: dest });
        setOutdoorPath(findOutdoorPath(userLocal, dest));
        focusWorld([userLocal[0], 3.2, userLocal[1]]);
      } else {
        setNavGoal(null);
        setOutdoorPath([]);
        focusWorld([dest[0], 4, dest[1]]);
      }
      setQuery(hit.item.nameFa);
      setOpen(false);
      return;
    }

    const room = hit.item;
    const interior = getInterior(room.buildingId);
    if (!interior) return;
    const door = doorNodeForRoom(interior, room.id);
    const ent = buildingEntrance(room.buildingId);

    // Exterior: only guide to the door — never enter / jump into the classroom
    if (mode === "exterior") {
      selectBuilding(room.buildingId, { openPanel: false });
      setTargetRoom(null, []);
      if (userLocal && ent) {
        setNavGoal({
          kind: "room",
          buildingId: room.buildingId,
          roomId: room.id,
          name: `${room.code} — ${room.nameFa}`,
          outdoorDest: ent,
          floor: room.floor,
        });
        setOutdoorPath(findOutdoorPath(userLocal, ent));
        focusWorld([userLocal[0], 3.2, userLocal[1]]);
      } else if (ent) {
        setNavGoal(null);
        setOutdoorPath([]);
        focusWorld([ent[0], 5, ent[1]]);
      }
      setQuery(`${room.code} — ${room.nameFa}`);
      setOpen(false);
      return;
    }

    // Already inside
    enterBuilding(room.buildingId, room.id, room.floor);
    const start =
      room.floor === 0
        ? nearestEntrance(interior, 0)
        : interior.nodes.find((n) => n.floor === room.floor && n.kind === "stairs") ||
          nearestEntrance(interior, room.floor);
    if (door && start) {
      setTargetRoom(room.id, findPath(interior, room.floor, start.id, door.id));
      focusWorld([door.position[0], 2, door.position[1]]);
    }
    setOutdoorPath([]);
    setNavGoal(null);
    setQuery(`${room.code} — ${room.nameFa}`);
    setOpen(false);
  };

  return (
    <div className={`campus-chrome ${ready ? "is-ready" : ""}`}>
      <div className="campus-search">
        <label className="sr-only" htmlFor="campus-q">
          جستجو
        </label>
        <input
          id="campus-q"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="جستجو…"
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
              const floorLabel = (buildingId: string, floor: number) => {
                if (buildingId === "engineering") {
                  return floor === 0 ? "همکف" : floor === 1 ? "طبقه اول" : "طبقه دوم";
                }
                return `طبقه ${floor + 1}`;
              };
              const sub =
                hit.type === "building"
                  ? "ساختمان"
                  : hit.type === "poi"
                    ? "محوطه"
                    : `${getBuilding(hit.item.buildingId)?.nameFa || ""} · ${floorLabel(hit.item.buildingId, hit.item.floor)}`;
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
      <LoginMenu />
    </div>
  );
}
