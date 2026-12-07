"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useCampusStore } from "@/store/campusStore";
import { SearchBar } from "./SearchBar";
import { LocateControl } from "./LocateControl";
import { InfoPanel } from "./InfoPanel";
import { NavigationWatcher } from "./NavigationWatcher";
import { NextClassToast } from "./NextClassToast";
import { VipSmsToast } from "./VipSmsToast";

const CampusScene = dynamic(() => import("./CampusScene").then((m) => m.CampusScene), {
  ssr: false,
  loading: () => <div className="campus-loading">در حال ساخت محوطه سه‌بعدی دانشگاه…</div>,
});

const InteriorScene = dynamic(() => import("./InteriorScene").then((m) => m.InteriorScene), {
  ssr: false,
  loading: () => <div className="campus-loading">ورود به فضای داخلی ساختمان…</div>,
});

/** Keep the app shell locked edge-to-edge so the WebGL map never letterboxes. */
function useMobileViewportHeight() {
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      const h = Math.ceil(
        Math.max(
          window.innerHeight || 0,
          document.documentElement.clientHeight || 0,
          window.visualViewport?.height || 0,
        ),
      );
      const w = Math.ceil(Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0));
      root.style.setProperty("--app-height", `${h}px`);
      root.style.setProperty("--app-width", `${w}px`);
      root.style.setProperty("--app-top", "0px");
      root.style.height = "100%";
      document.body.style.height = "100%";
      document.body.style.width = "100%";
      document.body.style.transform = "";
      window.dispatchEvent(new Event("resize"));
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
      {mode === "exterior" && <NextClassToast />}
      <VipSmsToast />
      <main className="campus-main">
        {mode === "interior" ? <InteriorScene /> : <CampusScene />}
        <InfoPanel />
        {mode === "exterior" && <LocateControl />}
      </main>
    </div>
  );
}
