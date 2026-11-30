export type Vec2 = [number, number];

export type RoomKind = "classroom" | "lab" | "office" | "service" | "hall" | "stairs" | "entrance";

export type BuildingId =
  | "engineering"
  | "humanities"
  | "architecture"
  | "law"
  | "science"
  | "library"
  | "admin"
  | "sports"
  | "mosque"
  | "it-center";

export type Building = {
  id: BuildingId;
  nameFa: string;
  nameEn: string;
  faculty?: string;
  floors: number;
  height: number;
  color: string;
  /** Closed polygon in local meters [x, z] (x=east, z=south). */
  footprint: Vec2[];
  entrance: Vec2;
  hasInterior: boolean;
  tags: string[];
};

export type OutdoorPoi = {
  id: string;
  nameFa: string;
  kind: "gate" | "parking" | "green" | "service" | "landmark";
  position: Vec2;
  tags: string[];
};

export type Room = {
  id: string;
  buildingId: BuildingId;
  floor: number;
  nameFa: string;
  code: string;
  kind: RoomKind;
  /** Local interior coords relative to building origin (min corner). */
  rect: { x: number; z: number; w: number; d: number };
  door?: Vec2;
};

export type NavNode = {
  id: string;
  floor: number;
  position: Vec2;
  kind: "corridor" | "door" | "stairs" | "entrance";
  roomId?: string;
};

export type NavEdge = {
  from: string;
  to: string;
};

export type BuildingInterior = {
  buildingId: BuildingId;
  /** Size of interior floor plate in meters. */
  size: { w: number; d: number };
  rooms: Room[];
  nodes: NavNode[];
  edges: NavEdge[];
};

export type CampusMeta = {
  nameFa: string;
  nameEn: string;
  origin: { lat: number; lon: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
};
