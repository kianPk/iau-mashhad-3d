import type { Building, BuildingInterior, CampusMeta, OutdoorPoi, Room, SatelliteMeta } from "./types";
import metaJson from "../../content/campus/meta.json";
import buildingsJson from "../../content/campus/buildings.json";
import poisJson from "../../content/campus/pois.json";
import interiorsBundle from "../../content/campus/interiors-bundle.json";
import satelliteMetaJson from "../../content/campus/satellite.meta.json";

export const campusMeta = metaJson as CampusMeta;
export const buildings = buildingsJson as unknown as Building[];
export const outdoorPois = poisJson as OutdoorPoi[];
export const satelliteMeta = satelliteMetaJson as SatelliteMeta;

export const interiorsById = interiorsBundle as unknown as Record<string, BuildingInterior>;

export const allRooms: Room[] = Object.values(interiorsById).flatMap((i) => i.rooms);

export function getBuilding(id: string) {
  return buildings.find((b) => b.id === id);
}

export function getInterior(id: string) {
  return interiorsById[id];
}

/** Named faculty / landmark buildings (hide tiny unlabeled boxes from search noise). */
export function primaryBuildings() {
  return buildings.filter((b) => (b.priority ?? 0) >= 40 || b.hasInterior);
}
