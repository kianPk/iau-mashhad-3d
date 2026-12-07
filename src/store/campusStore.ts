"use client";

import { create } from "zustand";
import type { BuildingId, Vec2 } from "@/lib/types";
import type { NavGoal } from "@/lib/navTypes";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { getDayNightState } from "@/lib/dayNight";

export type ViewMode = "exterior" | "interior";
export type CameraPreset = "focus" | "overview";

type CampusState = {
  mode: ViewMode;
  selectedBuildingId: BuildingId | null;
  hoveredBuildingId: BuildingId | null;
  interiorFloor: number;
  targetRoomId: string | null;
  pathPoints: Vec2[];
  outdoorPath: Vec2[];
  /** Live GPS / guided navigation destination (outdoor only). */
  navGoal: NavGoal | null;
  /** True when GPS is close enough to the outdoor door to allow entering. */
  navNearDoor: boolean;
  userLocal: Vec2 | null;
  locateError: string | null;
  cameraTarget: [number, number, number] | null;
  cameraFocusKey: number;
  cameraPreset: CameraPreset;
  query: string;
  panelOpen: boolean;
  nightFactor: number;

  setQuery: (q: string) => void;
  setNightFactor: (n: number) => void;
  hoverBuilding: (id: BuildingId | null) => void;
  selectBuilding: (id: BuildingId | null, opts?: { openPanel?: boolean }) => void;
  enterBuilding: (id: BuildingId, roomId?: string | null, floor?: number) => void;
  exitBuilding: () => void;
  setFloor: (floor: number) => void;
  setTargetRoom: (roomId: string | null, path: Vec2[]) => void;
  setOutdoorPath: (path: Vec2[]) => void;
  setNavGoal: (goal: NavGoal | null) => void;
  setNavNearDoor: (near: boolean) => void;
  setUserLocal: (pos: Vec2 | null, error?: string | null) => void;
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
  outdoorPath: [],
  navGoal: null,
  navNearDoor: false,
  userLocal: null,
  locateError: null,
  cameraTarget: null,
  cameraFocusKey: 0,
  cameraPreset: "focus",
  query: "",
  panelOpen: true,
  nightFactor: typeof window === "undefined" ? 0 : getDayNightState().night,

  setQuery: (q) => set({ query: q }),
  setNightFactor: (n) => set({ nightFactor: Math.max(0, Math.min(1, n)) }),
  hoverBuilding: (id) => set({ hoveredBuildingId: id }),
  selectBuilding: (id, opts) =>
    set({
      selectedBuildingId: id,
      panelOpen: opts?.openPanel === false ? false : !!id,
    }),
  enterBuilding: (id, roomId = null, floor = 0) =>
    set({
      mode: "interior",
      selectedBuildingId: id,
      interiorFloor: floor,
      targetRoomId: roomId,
      pathPoints: [],
      outdoorPath: [],
      navGoal: null,
      navNearDoor: false,
      panelOpen: true,
      cameraPreset: "focus",
      cameraFocusKey: Date.now(),
    }),
  exitBuilding: () => {
    const b = getCampusPlayBounds(80);
    set({
      mode: "exterior",
      interiorFloor: 0,
      pathPoints: [],
      navNearDoor: false,
      cameraPreset: "overview",
      cameraTarget: [b.cx, 3, b.cz],
      cameraFocusKey: Date.now(),
    });
  },
  setFloor: (floor) => set({ interiorFloor: floor, pathPoints: [] }),
  setTargetRoom: (roomId, path) => set({ targetRoomId: roomId, pathPoints: path, panelOpen: true }),
  setOutdoorPath: (path) => set({ outdoorPath: path }),
  setNavGoal: (goal) => set({ navGoal: goal, navNearDoor: false }),
  setNavNearDoor: (near) => set({ navNearDoor: near }),
  setUserLocal: (pos, error = null) => set({ userLocal: pos, locateError: error }),
  focusWorld: (pos) => set({ cameraTarget: pos, cameraFocusKey: Date.now(), cameraPreset: "focus" }),
  setPanelOpen: (open) => set({ panelOpen: open }),
}));
