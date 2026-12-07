"use client";

import { useEffect, useRef } from "react";
import { llToLocal } from "@/lib/geo";
import { findOutdoorPath } from "@/lib/outdoorNav";
import { useCampusStore } from "@/store/campusStore";

function dist(a: [number, number], b: [number, number]) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/**
 * Live GPS while navigating outdoors:
 * - camera always stays on the walker
 * - path is refreshed from the current GPS point
 * - NEVER auto-enters a building / classroom (that caused the jump bug)
 * - when near the outdoor door, only flags navNearDoor so the user can enter
 */
export function NavigationWatcher() {
  const watchId = useRef<number | null>(null);
  const lastRouteAt = useRef(0);

  useEffect(() => {
    if (!navigator.geolocation) return;

    const onPos = (pos: GeolocationPosition) => {
      const local = llToLocal(pos.coords.latitude, pos.coords.longitude);
      const store = useCampusStore.getState();
      store.setUserLocal(local, null);

      const goal = store.navGoal;
      if (!goal || store.mode !== "exterior") {
        if (store.navNearDoor) store.setNavNearDoor(false);
        return;
      }

      // Stay with the walker — never fly into a classroom
      store.focusWorld([local[0], 3.2, local[1]]);

      const now = Date.now();
      if (now - lastRouteAt.current > 1400) {
        lastRouteAt.current = now;
        store.setOutdoorPath(findOutdoorPath(local, goal.outdoorDest));
      }

      const accuracy = pos.coords.accuracy ?? 40;
      // Require being truly near the door; ignore loose / stale GPS
      const near =
        accuracy < 45 && dist(local, goal.outdoorDest) < Math.max(10, Math.min(16, accuracy * 0.45));
      store.setNavNearDoor(near);
    };

    const onErr = (err: GeolocationPositionError) => {
      if (err.code === err.PERMISSION_DENIED) {
        useCampusStore.getState().setUserLocal(null, "دسترسی به موقعیت رد شد");
      }
    };

    watchId.current = navigator.geolocation.watchPosition(onPos, onErr, {
      enableHighAccuracy: true,
      maximumAge: 1500,
      timeout: 15000,
    });

    return () => {
      if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    };
  }, []);

  return null;
}
