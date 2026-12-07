"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useCampusStore } from "@/store/campusStore";
import { SearchBar } from "./SearchBar";
import { LocateControl } from "./LocateControl";
import { InfoPanel } from "./InfoPanel";
import { NavigationWatcher } from "./NavigationWatcher";

const CampusScene = dynamic(() => import("./CampusScene").then((m) => m.CampusScene), {
  ssr: false,
  loading: () => <div className="campus-loading">در حال ساخت محوطه سه‌بعدی دانشگاه…</div>,
});

const InteriorScene = dynamic(() => import("./InteriorScene").then((m) => m.InteriorScene), {
  ssr: false,
  loading: () => <div className="campus-loading">ورود به فضای داخلی ساختمان…</div>,
});

/** Keep app height equal to the visible Safari/Chrome viewport (not under browser chrome). */
function useMobileViewportHeight() {
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      // Prefer full layout viewport so the map paints under browser chrome / safe areas
      const h = Math.round(Math.max(window.innerHeight, window.visualViewport?.height ?? 0));
      root.style.setProperty("--app-height", `${h}px`);
      root.style.setProperty("--app-top", "0px");
      root.style.height = `${h}px`;
      document.body.style.height = `${h}px`;
      document.body.style.transform = "";
    };
    sync();
    window.visualViewport?.addEventListener("resize", sync);
    window.visualViewport?.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    window.addEventListener("orientationchange", sync);
    return () => {
      window.visualViewport?.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      window.removeEventListener("orientationchange", sync);
    };
  }, []);
}

function useStandalone() {
  const [standalone, setStandalone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(display-mode: standalone)");
    const nav = window.navigator as Navigator & { standalone?: boolean };
    const check = () => setStandalone(mq.matches || nav.standalone === true);
    check();
    mq.addEventListener?.("change", check);
    return () => mq.removeEventListener?.("change", check);
  }, []);
  return standalone;
}

export function CampusApp() {
  useMobileViewportHeight();
  const standalone = useStandalone();
  const mode = useCampusStore((s) => s.mode);
  const exitBuilding = useCampusStore((s) => s.exitBuilding);

  return (
    <div className={`campus-app ${standalone ? "is-standalone" : ""}`}>
      <div className="campus-float-ui">
        <SearchBar />
        {mode === "interior" && (
          <button type="button" className="ghost-btn float-exit" onClick={exitBuilding}>
            محوطه دانشگاه
          </button>
        )}
      </div>

      <NavigationWatcher />
      <main className="campus-main">
        {mode === "interior" ? <InteriorScene /> : <CampusScene />}
        <InfoPanel />
        {mode === "exterior" && <LocateControl />}
      </main>
    </div>
  );
}
