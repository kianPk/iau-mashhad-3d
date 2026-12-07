"use client";

import { getBuilding, getInterior, allRooms } from "@/lib/campusData";
import { useCampusStore } from "@/store/campusStore";
import { doorNodeForRoom, findPath, nearestEntrance } from "@/lib/campusGraph";

export function InfoPanel() {
  const mode = useCampusStore((s) => s.mode);
  const selectedBuildingId = useCampusStore((s) => s.selectedBuildingId);
  const panelOpen = useCampusStore((s) => s.panelOpen);
  const interiorFloor = useCampusStore((s) => s.interiorFloor);
  const targetRoomId = useCampusStore((s) => s.targetRoomId);
  const enterBuilding = useCampusStore((s) => s.enterBuilding);
  const exitBuilding = useCampusStore((s) => s.exitBuilding);
  const setFloor = useCampusStore((s) => s.setFloor);
  const setTargetRoom = useCampusStore((s) => s.setTargetRoom);
  const setPanelOpen = useCampusStore((s) => s.setPanelOpen);
  const navGoal = useCampusStore((s) => s.navGoal);
  const navNearDoor = useCampusStore((s) => s.navNearDoor);

  if (!panelOpen || !selectedBuildingId) return null;
  const building = getBuilding(selectedBuildingId);
  if (!building) return null;
  const interior = getInterior(selectedBuildingId);
  const pendingRoomId =
    targetRoomId || (navGoal?.kind === "room" && navGoal.buildingId === selectedBuildingId ? navGoal.roomId : null);
  const target = allRooms.find((r) => r.id === pendingRoomId);
  const outdoorGuiding = mode === "exterior" && !!navGoal;

  return (
    <aside className="info-panel" aria-live="polite">
      <div className="info-head">
        <div>
          <h2>{building.nameFa}</h2>
          <p>{building.nameEn}</p>
        </div>
        <button type="button" className="icon-btn" onClick={() => setPanelOpen(false)} aria-label="بستن">
          ×
        </button>
      </div>
      <div className="info-glass-line" aria-hidden />

      <dl className="info-meta">
        <div>
          <dt>طبقات</dt>
          <dd>{building.floors}</dd>
        </div>
        {building.faculty && (
          <div>
            <dt>دانشکده</dt>
            <dd>{building.faculty}</dd>
          </div>
        )}
      </dl>

      {outdoorGuiding && target && (
        <p className="info-note route-hint">
          مقصد: {target.code} — اول مسیر آبی تا در ساختمان را بروید
          {navNearDoor ? "؛ الان نزدیک در هستید." : "."}
        </p>
      )}

      {mode === "exterior" && building.hasInterior && (!outdoorGuiding || navNearDoor) && (
        <button
          type="button"
          className="primary-btn"
          onClick={() => {
            try {
              const room =
                (pendingRoomId ? allRooms.find((r) => r.id === pendingRoomId) : null) ||
                (navGoal?.kind === "room" ? allRooms.find((r) => r.id === navGoal.roomId) : null);
              enterBuilding(building.id, room?.id ?? null, room?.floor ?? 0);
              if (room && interior) {
                const door = doorNodeForRoom(interior, room.id);
                const start =
                  room.floor === 0
                    ? nearestEntrance(interior, 0)
                    : interior.nodes.find((n) => n.floor === room.floor && n.kind === "stairs") ||
                      nearestEntrance(interior, room.floor);
                if (door && start) {
                  setTargetRoom(room.id, findPath(interior, room.floor, start.id, door.id));
                }
              }
            } catch (e) {
              console.error("enterBuilding failed", e);
            }
          }}
        >
          {target ? `ورود و مسیر داخل تا ${target.code}` : "ورود به داخل ساختمان"}
        </button>
      )}
      {mode === "exterior" && outdoorGuiding && !navNearDoor && (
        <p className="info-note route-hint">
          هنوز بیرون هستید — دوربین روی خودتان می‌ماند تا به در برسید.
        </p>
      )}
      {mode === "exterior" && !building.hasInterior && (
        <p className="info-note">این حجم از OSM است؛ نقشهٔ داخلی هنوز برایش فعال نیست.</p>
      )}
      <p className="info-note">
        {building.id === "engineering"
          ? "نقشهٔ طبقات بر اساس تابلوی راهنمای همکف / اول / دوم (یال‌های A–E) ساخته شده است."
          : "نقشهٔ داخلی فقط برای دانشکده فنی و مهندسی فعال است."}
      </p>

      {mode === "interior" && (
        <div className="interior-controls">
          <button type="button" className="ghost-btn" onClick={exitBuilding}>
            بازگشت به محوطه
          </button>
          <div className="floor-tabs" role="tablist" aria-label="طبقه">
            {Array.from({ length: building.floors }, (_, i) => {
              const label =
                building.id === "engineering"
                  ? i === 0
                    ? "همکف"
                    : i === 1
                      ? "طبقه اول"
                      : "طبقه دوم"
                  : `طبقه ${i + 1}`;
              return (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={interiorFloor === i}
                  className={interiorFloor === i ? "is-on" : ""}
                  onClick={() => setFloor(i)}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {target && (
            <div className="target-card">
              <strong>مقصد:</strong> {target.nameFa}
              <span>کد {target.code}</span>
            </div>
          )}
          {interior && (
            <ul className="room-list">
              {(["A", "B", "C", "D", "E", ""] as const).flatMap((wing) => {
                const rooms = interior.rooms
                  .filter(
                    (r) =>
                      r.floor === interiorFloor &&
                      (r.kind === "classroom" || r.kind === "lab" || r.kind === "hall") &&
                      (wing ? r.code.startsWith(wing) : !/^[A-E]/.test(r.code)),
                  )
                  .sort((a, b) => a.code.localeCompare(b.code, "en"));
                if (!rooms.length) return [];
                return [
                  ...(wing
                    ? [
                        <li key={`wing-${wing}`} className="room-wing">
                          یال {wing}
                        </li>,
                      ]
                    : [
                        <li key="wing-other" className="room-wing">
                          سایر
                        </li>,
                      ]),
                  ...rooms.map((r) => (
                    <li key={r.id}>
                      <button
                        type="button"
                        className={r.id === targetRoomId ? "is-on" : ""}
                        onClick={() => {
                          const start = nearestEntrance(interior, interiorFloor);
                          const door = doorNodeForRoom(interior, r.id);
                          if (start && door) setTargetRoom(r.id, findPath(interior, interiorFloor, start.id, door.id));
                          else setTargetRoom(r.id, []);
                        }}
                      >
                        <span className="room-code">{r.code}</span> {r.nameFa}
                      </button>
                    </li>
                  )),
                ];
              })}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}
