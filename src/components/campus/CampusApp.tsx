"use client";

import { useEffect, useState } from "react";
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
      const vv = window.visualViewport;
      const h = Math.round(vv?.height ?? window.innerHeight);
      const top = Math.round(vv?.offsetTop ?? 0);
      root.style.setProperty("--app-height", `${h}px`);
      root.style.setProperty("--app-top", `${top}px`);
      root.style.height = `${h}px`;
      document.body.style.height = `${h}px`;
      // pull layout with the visual viewport when Safari collapses/expands chrome
      document.body.style.transform = top ? `translateY(${top}px)` : "";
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

function FullscreenButton() {
  const [on, setOn] = useState(false);
  const standalone = useStandalone();

  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  if (standalone) return null;

  const toggle = async () => {
    try {
      if (!document.fullscreenElement) {
        const el = document.documentElement as HTMLElement & {
          webkitRequestFullscreen?: () => void;
        };
        if (el.requestFullscreen) await el.requestFullscreen();
        else el.webkitRequestFullscreen?.();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // iOS Safari: no Fullscreen API — ask user to Add to Home Screen
      window.alert("برای تمام‌صفحه در آیفون: Share → Add to Home Screen");
    }
  };

  return (
    <button type="button" className="fs-btn" onClick={toggle} aria-label="تمام صفحه" title="تمام صفحه">
      {on ? "⤢" : "⛶"}
    </button>
  );
}

export function CampusApp() {
  useMobileViewportHeight();
  const standalone = useStandalone();
  const mode = useCampusStore((s) => s.mode);
  const exitBuilding = useCampusStore((s) => s.exitBuilding);

  return (
    <div className={`campus-app ${standalone ? "is-standalone" : ""}`}>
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
        <div className="top-actions">
          <FullscreenButton />
          {mode === "interior" && (
            <button type="button" className="ghost-btn top-exit" onClick={exitBuilding}>
              محوطه دانشگاه
            </button>
          )}
        </div>
      </header>

      <main className="campus-main">
        {mode === "interior" ? <InteriorScene /> : <CampusScene />}
        <InfoPanel />
        {mode === "exterior" && <LocateControl />}
      </main>
    </div>
  );
}
