"use client";

import { useEffect, useRef } from "react";
import { llToLocal } from "@/lib/geo";
import { getInterior } from "@/lib/campusData";
import { doorNodeForRoom, findPath, nearestEntrance } from "@/lib/campusGraph";
import { buildingEntrance, findOutdoorPath } from "@/lib/outdoorNav";
import { useCampusStore } from "@/store/campusStore";

function dist(a: [number, number], b: [number, number]) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/**
 * Live GPS + outdoor guidance:
 * - path always starts from the user's current position
 * - camera stays with the user (does not jump into a classroom)
 * - when close to the building door, switch to interior routing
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
      const mode = store.mode;

      // Keep camera with the walker while navigating outdoors
      if (goal && mode === "exterior") {
        store.focusWorld([local[0], 3.2, local[1]]);

        const now = Date.now();
        if (now - lastRouteAt.current > 1200) {
          lastRouteAt.current = now;
          const path = findOutdoorPath(local, goal.outdoorDest);
          store.setOutdoorPath(path);
        }

        // Arrive at door → enter building and draw indoor path
        if (dist(local, goal.outdoorDest) < 22) {
          if (goal.kind === "room") {
            const interior = getInterior(goal.buildingId);
            store.enterBuilding(goal.buildingId, goal.roomId, goal.floor);
            if (interior) {
              const door = doorNodeForRoom(interior, goal.roomId);
              const start =
                goal.floor === 0
                  ? nearestEntrance(interior, 0)
                  : interior.nodes.find((n) => n.floor === goal.floor && n.kind === "stairs") ||
                    nearestEntrance(interior, goal.floor);
              if (door && start) {
                store.setTargetRoom(goal.roomId, findPath(interior, goal.floor, start.id, door.id));
              } else {
                store.setTargetRoom(goal.roomId, []);
              }
            }
            store.setNavGoal(null);
          } else if (goal.kind === "building") {
            const ent = buildingEntrance(goal.buildingId);
            store.selectBuilding(goal.buildingId);
            if (ent) store.focusWorld([ent[0], 4, ent[1]]);
            store.setOutdoorPath([]);
            store.setNavGoal(null);
          } else {
            store.setOutdoorPath([]);
            store.setNavGoal(null);
          }
        }
      }
    };

    const onErr = (err: GeolocationPositionError) => {
      // keep last known position; only surface hard denials
      if (err.code === err.PERMISSION_DENIED) {
        useCampusStore.getState().setUserLocal(null, "دسترسی به موقعیت رد شد");
      }
    };

    watchId.current = navigator.geolocation.watchPosition(onPos, onErr, {
      enableHighAccuracy: true,
      maximumAge: 2000,
      timeout: 15000,
    });

    return () => {
      if (watchId.current != null) navigator.geolocation.clearWatch(watchId.current);
    };
  }, []);

  return null;
}
