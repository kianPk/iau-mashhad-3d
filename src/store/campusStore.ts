"use client";

import { create } from "zustand";
import type { BuildingId, Vec2 } from "@/lib/types";
import { getCampusPlayBounds } from "@/lib/campusBounds";

export type ViewMode = "exterior" | "interior";
export type CameraPreset = "focus" | "overview";

type CampusState = {
  mode: ViewMode;
  selectedBuildingId: BuildingId | null;
  hoveredBuildingId: BuildingId | null;
  interiorFloor: number;
  targetRoomId: string | null;
  pathPoints: Vec2[];
  cameraTarget: [number, number, number] | null;
  cameraFocusKey: number;
  cameraPreset: CameraPreset;
  query: string;
  panelOpen: boolean;

  setQuery: (q: string) => void;
  hoverBuilding: (id: BuildingId | null) => void;
  selectBuilding: (id: BuildingId | null) => void;
  enterBuilding: (id: BuildingId, roomId?: string | null, floor?: number) => void;
  exitBuilding: () => void;
  setFloor: (floor: number) => void;
  setTargetRoom: (roomId: string | null, path: Vec2[]) => void;
  focusWorld: (pos: [number, number, number]) => void;
  setPanelOpen: (open: boolean) => void;
};

export const useCampusStore = create<CampusState>((set) => ({
  mode: "exterior",
  selectedBuildingId: null,
  hoveredBuildingId: null,
  interiorFloor: 0,
  targetRoomId: null,
  pathPoints: [],
  cameraTarget: null,
  cameraFocusKey: 0,
  cameraPreset: "focus",
  query: "",
  panelOpen: true,

  setQuery: (q) => set({ query: q }),
  hoverBuilding: (id) => set({ hoveredBuildingId: id }),
  selectBuilding: (id) => set({ selectedBuildingId: id, panelOpen: !!id }),
  enterBuilding: (id, roomId = null, floor = 0) =>
    set({
      mode: "interior",
      selectedBuildingId: id,
      interiorFloor: floor,
      targetRoomId: roomId,
      pathPoints: [],
      panelOpen: true,
      cameraPreset: "focus",
      cameraFocusKey: Date.now(),
    }),
  exitBuilding: () => {
    const b = getCampusPlayBounds(80);
    set({
      mode: "exterior",
      interiorFloor: 0,
      targetRoomId: null,
      pathPoints: [],
      cameraPreset: "overview",
      cameraTarget: [b.cx, 3, b.cz],
      cameraFocusKey: Date.now(),
    });
  },
  setFloor: (floor) => set({ interiorFloor: floor, pathPoints: [] }),
  setTargetRoom: (roomId, path) => set({ targetRoomId: roomId, pathPoints: path, panelOpen: true }),
  focusWorld: (pos) => set({ cameraTarget: pos, cameraFocusKey: Date.now(), cameraPreset: "focus" }),
  setPanelOpen: (open) => set({ panelOpen: open }),
}));
