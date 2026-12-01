"use client";

import { useCallback, useState } from "react";
import { llToLocal } from "@/lib/geo";
import { useCampusStore } from "@/store/campusStore";

/** Small circular floating locate button (bottom of screen). */
export function LocateControl() {
  const setUserLocal = useCampusStore((s) => s.setUserLocal);
  const focusWorld = useCampusStore((s) => s.focusWorld);
  const userLocal = useCampusStore((s) => s.userLocal);
  const locateError = useCampusStore((s) => s.locateError);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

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
        setToast("موقعیت به‌روز شد");
        window.setTimeout(() => setToast(null), 2200);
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
  }, [focusWorld, setUserLocal]);

  return (
    <div className="locate-fab-wrap">
      {(toast || locateError) && <div className="locate-toast">{toast || locateError}</div>}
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
  );
}
