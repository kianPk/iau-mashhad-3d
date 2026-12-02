"use client";

import { useEffect, useMemo, useState } from "react";
import type { Building } from "@/lib/types";
import { BuildingMesh } from "./BuildingMesh";

/** Mount buildings a few per frame so prepBuilding/mergeGeometries never freezes the tab. */
export function ProgressiveBuildings({ buildings }: { buildings: Building[] }) {
  const ordered = useMemo(
    () => [...buildings].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0)),
    [buildings],
  );
  const [count, setCount] = useState(() => Math.min(2, ordered.length));

  useEffect(() => {
    if (count >= ordered.length) return;
    let alive = true;
    const step = () => {
      if (!alive) return;
      setCount((c) => Math.min(ordered.length, c + 1));
    };
    let idleId = 0;
    let timeoutId = 0;
    if ("requestIdleCallback" in window) {
      idleId = (
        window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }
      ).requestIdleCallback(step, { timeout: 80 });
    } else {
      timeoutId = window.setTimeout(step, 32);
    }
    return () => {
      alive = false;
      if (idleId && "cancelIdleCallback" in window) {
        (window as Window & { cancelIdleCallback: (n: number) => void }).cancelIdleCallback(idleId);
      }
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [count, ordered.length]);

  return (
    <>
      {ordered.slice(0, count).map((building) => (
        <BuildingMesh key={building.id} building={building} />
      ))}
    </>
  );
}
