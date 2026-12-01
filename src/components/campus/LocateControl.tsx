"use client";

import { useCallback, useState } from "react";
import { llToLocal } from "@/lib/geo";
import { useCampusStore } from "@/store/campusStore";

export function LocateControl() {
  const setUserLocal = useCampusStore((s) => s.setUserLocal);
  const focusWorld = useCampusStore((s) => s.focusWorld);
  const userLocal = useCampusStore((s) => s.userLocal);
  const locateError = useCampusStore((s) => s.locateError);
  const [busy, setBusy] = useState(false);

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setUserLocal(null, "مرورگر موقعیت مکانی را پشتیبانی نمی‌کند");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const local = llToLocal(pos.coords.latitude, pos.coords.longitude);
        setUserLocal(local, null);
        focusWorld([local[0], 3, local[1]]);
        setBusy(false);
      },
      (err) => {
        setUserLocal(null, err.message || "دسترسی به موقعیت رد شد");
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 },
    );
  }, [focusWorld, setUserLocal]);

  return (
    <div className="locate-wrap">
      <button type="button" className="locate-btn" onClick={locate} disabled={busy}>
        {busy ? "در حال یافتن…" : userLocal ? "به‌روزرسانی موقعیتم" : "موقعیت من روی نقشه"}
      </button>
      {locateError && <span className="locate-err">{locateError}</span>}
      {userLocal && !locateError && <span className="locate-ok">موقعیت شما روی نقشه مشخص شد</span>}
    </div>
  );
}
