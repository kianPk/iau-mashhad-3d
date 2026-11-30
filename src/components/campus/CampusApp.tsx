"use client";

import dynamic from "next/dynamic";
import { campusMeta } from "@/lib/campusData";
import { useCampusStore } from "@/store/campusStore";
import { SearchBar } from "./SearchBar";
import { InfoPanel } from "./InfoPanel";

const CampusScene = dynamic(() => import("./CampusScene").then((m) => m.CampusScene), {
  ssr: false,
  loading: () => <div className="campus-loading">در حال بارگذاری نقشه سه‌بعدی…</div>,
});

const InteriorScene = dynamic(() => import("./InteriorScene").then((m) => m.InteriorScene), {
  ssr: false,
  loading: () => <div className="campus-loading">ورود به ساختمان…</div>,
});

export function CampusApp() {
  const mode = useCampusStore((s) => s.mode);
  const selectedBuildingId = useCampusStore((s) => s.selectedBuildingId);
  const exitBuilding = useCampusStore((s) => s.exitBuilding);

  return (
    <div className="campus-app">
      <header className="campus-top">
        <div className="brand">
          <span className="brand-mark" aria-hidden />
          <div>
            <h1>نقشه سه‌بعدی پردیس</h1>
            <p>{campusMeta.nameFa}</p>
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
        {mode === "exterior" || !selectedBuildingId ? <CampusScene /> : <InteriorScene />}
        <InfoPanel />
      </main>

      <footer className="campus-hint">
        {mode === "exterior"
          ? "بچرخانید، زوم کنید، روی ساختمان کلیک کنید یا کلاس را جستجو کنید."
          : "طبقه را عوض کنید، روی کلاس بزنید تا مسیر آبی نمایش داده شود."}
      </footer>
    </div>
  );
}
