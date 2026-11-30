import type { Building, BuildingInterior, CampusMeta, OutdoorPoi, Room } from "./types";
import metaJson from "../../content/campus/meta.json";
import buildingsJson from "../../content/campus/buildings.json";
import poisJson from "../../content/campus/pois.json";

import engineering from "../../content/campus/rooms/engineering.json";
import humanities from "../../content/campus/rooms/humanities.json";
import architecture from "../../content/campus/rooms/architecture.json";
import law from "../../content/campus/rooms/law.json";
import science from "../../content/campus/rooms/science.json";
import library from "../../content/campus/rooms/library.json";
import admin from "../../content/campus/rooms/admin.json";
import itCenter from "../../content/campus/rooms/it-center.json";
import sports from "../../content/campus/rooms/sports.json";
import mosque from "../../content/campus/rooms/mosque.json";

export const campusMeta = metaJson as CampusMeta;
export const buildings = buildingsJson as Building[];
export const outdoorPois = poisJson as OutdoorPoi[];

const interiorsList = [
  engineering,
  humanities,
  architecture,
  law,
  science,
  library,
  admin,
  itCenter,
  sports,
  mosque,
] as BuildingInterior[];

export const interiorsById: Record<string, BuildingInterior> = Object.fromEntries(
  interiorsList.map((i) => [i.buildingId, i]),
);

export const allRooms: Room[] = interiorsList.flatMap((i) => i.rooms);

export function getBuilding(id: string) {
  return buildings.find((b) => b.id === id);
}

export function getInterior(id: string) {
  return interiorsById[id];
}
