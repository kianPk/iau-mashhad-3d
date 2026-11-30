/** Photo facades disabled — stretched campus photos looked wrong on OSM footprints.
 *  Buildings use tileable procedural facades with correct UV repeat instead.
 */
export const FACADE_PHOTOS: Record<string, string> = {};

export function facadePhotoFor(buildingId: string): string | null {
  void buildingId;
  return null;
}
