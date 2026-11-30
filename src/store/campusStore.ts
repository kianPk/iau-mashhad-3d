"use client";

import { create } from "zustand";
import type { BuildingId, Vec2 } from "@/lib/types";

export type ViewMode = "exterior" | "interior";

type CampusState = {
  mode: ViewMode;
  selectedBuildingId: BuildingId | null;
  hoveredBuildingId: BuildingId | null;
  interiorFloor: number;
  targetRoomId: string | null;
  pathPoints: Vec2[];
  cameraTarget: [number, number, number] | null;
  cameraFocusKey: number;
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
      cameraFocusKey: Date.now(),
    }),
  exitBuilding: () =>
    set({
      mode: "exterior",
      interiorFloor: 0,
      targetRoomId: null,
      pathPoints: [],
      cameraFocusKey: Date.now(),
    }),
  setFloor: (floor) => set({ interiorFloor: floor, pathPoints: [], targetRoomId: null }),
  setTargetRoom: (roomId, path) => set({ targetRoomId: roomId, pathPoints: path, panelOpen: true }),
  focusWorld: (pos) => set({ cameraTarget: pos, cameraFocusKey: Date.now() }),
  setPanelOpen: (open) => set({ panelOpen: open }),
}));
