import type { Vec2 } from "./types";

/** Active outdoor navigation goal — always outdoor world coords, never interior room rects. */
export type NavGoal =
  | { kind: "poi"; name: string; outdoorDest: Vec2 }
  | { kind: "building"; buildingId: string; name: string; outdoorDest: Vec2 }
  | {
      kind: "room";
      buildingId: string;
      roomId: string;
      name: string;
      outdoorDest: Vec2;
      floor: number;
    };
