/** Base path for GitHub Pages (`/iau-mashhad-3d`) or empty for local/dev. */
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function asset(path: string) {
  if (!path.startsWith("/")) return `${basePath}/${path}`;
  return `${basePath}${path}`;
}
