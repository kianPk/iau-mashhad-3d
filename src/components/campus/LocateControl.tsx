"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { llToLocal } from "@/lib/geo";
import { searchCampus, type SearchHit } from "@/lib/search";
import { getBuilding } from "@/lib/campusData";
import { buildingEntrance, findOutdoorPath } from "@/lib/outdoorNav";
import { useCampusStore } from "@/store/campusStore";

/** Floating locate + glass “کجا می‌روید؟” route picker. */
export function LocateControl() {
  const setUserLocal = useCampusStore((s) => s.setUserLocal);
  const focusWorld = useCampusStore((s) => s.focusWorld);
  const userLocal = useCampusStore((s) => s.userLocal);
  const locateError = useCampusStore((s) => s.locateError);
  const setOutdoorPath = useCampusStore((s) => s.setOutdoorPath);
  const selectBuilding = useCampusStore((s) => s.selectBuilding);
  const setTargetRoom = useCampusStore((s) => s.setTargetRoom);

  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [routeOpen, setRouteOpen] = useState(false);
  const [animIn, setAnimIn] = useState(false);
  const [q, setQ] = useState("");

  const hits = useMemo(() => searchCampus(q, 8), [q]);

  useEffect(() => {
    if (!routeOpen) {
      setAnimIn(false);
      return;
    }
    const id = window.requestAnimationFrame(() => setAnimIn(true));
    return () => window.cancelAnimationFrame(id);
  }, [routeOpen]);

  const openRouteSheet = useCallback(() => {
    setQ("");
    setRouteOpen(true);
  }, []);

  const closeRouteSheet = useCallback(() => {
    setAnimIn(false);
    window.setTimeout(() => setRouteOpen(false), 220);
  }, []);

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setUserLocal(null, "موقعیت پشتیبانی نمی‌شود");
      setToast("موقعیت پشتیبانی نمی‌شود");
      return;
    }
    setBusy(true);
    setToast(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const local = llToLocal(pos.coords.latitude, pos.coords.longitude);
        setUserLocal(local, null);
        focusWorld([local[0], 3, local[1]]);
        setBusy(false);
        setToast("موقعیت پیدا شد — مقصد را انتخاب کنید");
        window.setTimeout(() => setToast(null), 2600);
        openRouteSheet();
      },
      (err) => {
        const msg = err.message || "دسترسی به موقعیت رد شد";
        setUserLocal(null, msg);
        setBusy(false);
        setToast(msg);
        window.setTimeout(() => setToast(null), 3200);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 },
    );
  }, [focusWorld, openRouteSheet, setUserLocal]);

  const applyHit = (hit: SearchHit) => {
    const from = useCampusStore.getState().userLocal;
    if (!from) {
      setToast("اول موقعیت خود را فعال کنید");
      window.setTimeout(() => setToast(null), 2200);
      return;
    }

    if (hit.type === "building") {
      selectBuilding(hit.item.id);
      const ent = buildingEntrance(hit.item.id) || ([hit.item.entrance[0], hit.item.entrance[1]] as [number, number]);
      setOutdoorPath(findOutdoorPath(from, ent));
      focusWorld([ent[0], 4, ent[1]]);
      setTargetRoom(null, []);
      closeRouteSheet();
      setToast(`مسیر تا ${hit.item.nameFa}`);
      window.setTimeout(() => setToast(null), 2400);
      return;
    }

    if (hit.type === "poi") {
      selectBuilding(null);
      const dest: [number, number] = [hit.item.position[0], hit.item.position[1]];
      setOutdoorPath(findOutdoorPath(from, dest));
      focusWorld([dest[0], 4, dest[1]]);
      closeRouteSheet();
      setToast(`مسیر تا ${hit.item.nameFa}`);
      window.setTimeout(() => setToast(null), 2400);
      return;
    }

    // room → walk to building entrance outdoors
    const room = hit.item;
    selectBuilding(room.buildingId);
    setTargetRoom(room.id, []);
    const ent = buildingEntrance(room.buildingId);
    if (ent) {
      setOutdoorPath(findOutdoorPath(from, ent));
      focusWorld([ent[0], 5, ent[1]]);
    }
    closeRouteSheet();
    const bName = getBuilding(room.buildingId)?.nameFa || "";
    setToast(`مسیر تا ${room.code} — ${bName}`);
    window.setTimeout(() => setToast(null), 2600);
  };

  return (
    <>
      <div className="locate-fab-wrap">
        {(toast || locateError) && <div className="locate-toast">{toast || locateError}</div>}
        {userLocal && !routeOpen && (
          <button type="button" className="route-fab" onClick={openRouteSheet} aria-label="کجا می‌روید؟">
            کجا می‌روید؟
          </button>
        )}
        <button
          type="button"
          className={`locate-fab ${userLocal ? "is-on" : ""} ${busy ? "is-busy" : ""}`}
          onClick={locate}
          disabled={busy}
          aria-label={userLocal ? "به‌روزرسانی موقعیت" : "موقعیت من روی نقشه"}
          title={userLocal ? "به‌روزرسانی موقعیت" : "موقعیت من روی نقشه"}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
            <circle cx="12" cy="12" r="3.2" fill="currentColor" />
            <path
              d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="2" fill="none" />
          </svg>
        </button>
      </div>

      {routeOpen && (
        <div className={`route-sheet ${animIn ? "is-in" : ""}`} role="dialog" aria-label="انتخاب مقصد">
          <div className="route-sheet-glass">
            <div className="route-sheet-head">
              <strong>کجا می‌روید؟</strong>
              <button type="button" className="icon-btn" onClick={closeRouteSheet} aria-label="بستن">
                ×
              </button>
            </div>
            <input
              className="route-sheet-input"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="دانشکده، کلاس، سلف…"
              autoFocus
              autoComplete="off"
            />
            <ul className="route-sheet-list">
              {hits.length === 0 && q.trim() && (
                <li className="route-sheet-empty">نتیجه‌ای پیدا نشد</li>
              )}
              {!q.trim() && (
                <li className="route-sheet-empty">نام مقصد را بنویسید</li>
              )}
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
                      : getBuilding(hit.item.buildingId)?.nameFa || "کلاس";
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
          </div>
        </div>
      )}
    </>
  );
}
