"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { asset } from "@/lib/basePath";
import { useCampusStore } from "@/store/campusStore";
import { SearchBar } from "./SearchBar";
import { LocateControl } from "./LocateControl";
import { InfoPanel } from "./InfoPanel";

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
      const h = window.visualViewport?.height ?? window.innerHeight;
      root.style.setProperty("--app-height", `${Math.round(h)}px`);
      // lock body scroll bounce that reveals gaps behind Safari bars
      root.style.height = `${Math.round(h)}px`;
      document.body.style.height = `${Math.round(h)}px`;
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

export function CampusApp() {
  useMobileViewportHeight();
  const mode = useCampusStore((s) => s.mode);
  const exitBuilding = useCampusStore((s) => s.exitBuilding);

  return (
    <div className="campus-app">
      <header className="campus-top">
        <div className="brand">
          <img
            src={asset("/brand/iau-logo.png")}
            alt="لوگوی دانشگاه آزاد اسلامی"
            width={56}
            height={56}
            className="brand-logo"
          />
          <div>
            <h1>دانشگاه آزاد اسلامی</h1>
          </div>
        </div>
        <SearchBar />
        {mode === "interior" && (
          <button type="button" className="ghost-btn top-exit" onClick={exitBuilding}>
            محوطه دانشگاه
          </button>
        )}
      </header>

      <main className="campus-main">
        {mode === "interior" ? <InteriorScene /> : <CampusScene />}
        <InfoPanel />
        {mode === "exterior" && <LocateControl />}
      </main>
    </div>
  );
}
