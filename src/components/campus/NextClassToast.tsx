"use client";

import { useEffect, useMemo, useState } from "react";
import { getBuilding, allRooms } from "@/lib/campusData";
import { llToLocal } from "@/lib/geo";
import { buildingEntrance, findOutdoorPath } from "@/lib/outdoorNav";
import {
  findNextClass,
  loadAccount,
  loadSession,
  type NextClassInfo,
  type StudentAccount,
} from "@/lib/studentSchedule";
import { useCampusStore } from "@/store/campusStore";

function formatUntil(info: NextClassInfo) {
  if (info.status === "now") return "الان در حال برگزاری";
  if (info.minutesUntil < 60) return `${info.minutesUntil} دقیقه دیگر`;
  const h = Math.floor(info.minutesUntil / 60);
  const m = info.minutesUntil % 60;
  return m ? `${h} ساعت و ${m} دقیقه دیگر` : `${h} ساعت دیگر`;
}

/** Floating next-class card for logged-in students. */
export function NextClassToast() {
  const [account, setAccount] = useState<StudentAccount | null>(null);
  const [info, setInfo] = useState<NextClassInfo | null>(null);
  const [visible, setVisible] = useState(false);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  const userLocal = useCampusStore((s) => s.userLocal);
  const setNavGoal = useCampusStore((s) => s.setNavGoal);
  const setOutdoorPath = useCampusStore((s) => s.setOutdoorPath);
  const selectBuilding = useCampusStore((s) => s.selectBuilding);
  const setTargetRoom = useCampusStore((s) => s.setTargetRoom);
  const focusWorld = useCampusStore((s) => s.focusWorld);
  const setUserLocal = useCampusStore((s) => s.setUserLocal);
  const mode = useCampusStore((s) => s.mode);

  useEffect(() => {
    const refresh = () => {
      const session = loadSession();
      if (!session) {
        setAccount(null);
        setInfo(null);
        setVisible(false);
        return;
      }
      const acc = loadAccount(session.studentId);
      setAccount(acc);
      if (!acc?.schedule.length) {
        setInfo(null);
        setVisible(false);
        return;
      }
      const next = findNextClass(acc.schedule);
      setInfo(next);
      if (!next) {
        setVisible(false);
        return;
      }
      const key = `${next.entry.id}-${next.entry.day}-${next.entry.start}`;
      setVisible(dismissedKey !== key);
    };

    refresh();
    const onCustom = () => refresh();
    window.addEventListener("storage", onCustom);
    window.addEventListener("iau-student-changed", onCustom);
    const tick = window.setInterval(refresh, 30_000);
    const show = window.setTimeout(refresh, 500);
    return () => {
      window.removeEventListener("storage", onCustom);
      window.removeEventListener("iau-student-changed", onCustom);
      window.clearInterval(tick);
      window.clearTimeout(show);
    };
  }, [dismissedKey]);

  const buildingName = useMemo(() => {
    if (!info) return "";
    return getBuilding(info.entry.buildingId)?.nameFa || "دانشکده";
  }, [info]);

  if (!visible || !info || !account || mode !== "exterior") return null;

  const startRoute = (from: [number, number] | null) => {
    const room = allRooms.find((r) => r.id === info.entry.roomId);
    const ent = buildingEntrance(info.entry.buildingId);
    if (!ent) return;

    selectBuilding(info.entry.buildingId, { openPanel: false });
    setTargetRoom(null, []);
    setNavGoal({
      kind: "room",
      buildingId: info.entry.buildingId,
      roomId: info.entry.roomId,
      name: `${info.entry.roomCode} — ${info.entry.title}`,
      outdoorDest: ent,
      floor: room?.floor ?? 0,
    });

    if (from) {
      setOutdoorPath(findOutdoorPath(from, ent));
      focusWorld([from[0], 3.2, from[1]]);
    } else {
      setOutdoorPath([]);
      focusWorld([ent[0], 5, ent[1]]);
    }
  };

  const routeToClass = () => {
    if (userLocal) {
      startRoute(userLocal);
      return;
    }
    if (!navigator.geolocation) {
      startRoute(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const local = llToLocal(pos.coords.latitude, pos.coords.longitude);
        setUserLocal(local, null);
        startRoute(local);
      },
      () => startRoute(null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 },
    );
  };

  const dismiss = () => {
    const key = `${info.entry.id}-${info.entry.day}-${info.entry.start}`;
    setDismissedKey(key);
    setVisible(false);
  };

  return (
    <div className="next-class-toast is-in" role="status" aria-live="polite">
      <div className="next-class-glass">
        <div className="next-class-top">
          <span className={`next-class-badge ${info.status}`}>
            {info.status === "now" ? "کلاس فعلی" : "کلاس بعدی"}
          </span>
          <button type="button" className="next-class-close" onClick={dismiss} aria-label="بستن">
            ×
          </button>
        </div>
        <strong className="next-class-title">{info.entry.title}</strong>
        <p className="next-class-meta">
          {info.dayLabel} · {info.entry.start}–{info.entry.end}
          <span>{formatUntil(info)}</span>
        </p>
        <p className="next-class-place">
          {buildingName} · کلاس {info.entry.roomCode}
        </p>
        <div className="next-class-actions">
          <button type="button" className="next-class-route" onClick={routeToClass}>
            مسیر تا کلاس
          </button>
        </div>
      </div>
    </div>
  );
}
