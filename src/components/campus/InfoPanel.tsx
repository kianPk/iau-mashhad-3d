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

  if (!panelOpen || !selectedBuildingId) return null;
  const building = getBuilding(selectedBuildingId);
  if (!building) return null;
  const interior = getInterior(selectedBuildingId);
  const target = allRooms.find((r) => r.id === targetRoomId);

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

      {mode === "exterior" && building.hasInterior && (
        <button type="button" className="primary-btn" onClick={() => enterBuilding(building.id)}>
          ورود به داخل ساختمان
        </button>
      )}

      {mode === "interior" && (
        <div className="interior-controls">
          <button type="button" className="ghost-btn" onClick={exitBuilding}>
            بازگشت به محوطه
          </button>
          <div className="floor-tabs" role="tablist" aria-label="طبقه">
            {Array.from({ length: building.floors }, (_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={interiorFloor === i}
                className={interiorFloor === i ? "is-on" : ""}
                onClick={() => setFloor(i)}
              >
                طبقه {i + 1}
              </button>
            ))}
          </div>
          {target && (
            <div className="target-card">
              <strong>مقصد:</strong> {target.nameFa}
              <span>کد {target.code}</span>
            </div>
          )}
          {interior && (
            <ul className="room-list">
              {interior.rooms
                .filter((r) => r.floor === interiorFloor && (r.kind === "classroom" || r.kind === "lab"))
                .slice(0, 12)
                .map((r) => (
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
                      {r.nameFa}
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}
    </aside>
  );
}
