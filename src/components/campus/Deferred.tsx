"use client";

import { useEffect, useState, type ReactNode } from "react";

/** Mount children only after `delayMs`, so the first paint stays interactive. */
export function Deferred({
  delayMs = 600,
  children,
}: {
  delayMs?: number;
  children: ReactNode;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let idleId = 0;
    const timer = window.setTimeout(() => {
      const start = () => setOn(true);
      if ("requestIdleCallback" in window) {
        idleId = (window as Window & { requestIdleCallback: (cb: () => void) => number }).requestIdleCallback(
          start,
          { timeout: 1200 },
        );
      } else {
        start();
      }
    }, delayMs);
    return () => {
      window.clearTimeout(timer);
      if (idleId && "cancelIdleCallback" in window) {
        (window as Window & { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(idleId);
      }
    };
  }, [delayMs]);
  if (!on) return null;
  return <>{children}</>;
}
