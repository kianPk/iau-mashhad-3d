/** Photo facades disabled — stretched campus photos looked wrong on OSM footprints.
 *  Buildings use tileable procedural facades with correct UV repeat instead.
 */
export const FACADE_PHOTOS: Record<string, string> = {};

export function facadePhotoFor(_buildingId: string): string | null {
  return null;
}
