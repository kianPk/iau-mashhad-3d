"use client";

import { useEffect, useMemo, useState } from "react";
type IdleWindow = Window & {
  requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
  cancelIdleCallback: (id: number) => void;
};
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

    const w = window as IdleWindow;
    if (typeof w.requestIdleCallback === "function") {
      const idleId = w.requestIdleCallback(step, { timeout: 80 });
      return () => {
        alive = false;
        w.cancelIdleCallback(idleId);
      };
    }

    const timeoutId = window.setTimeout(step, 32);
    return () => {
      alive = false;
      window.clearTimeout(timeoutId);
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
