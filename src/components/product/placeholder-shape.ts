import type { VesselShape } from "./vessel";

/** Picks a stand-in drawing from a product or category address until it has a photograph. */
export function placeholderShape(slug: string): VesselShape {
  if (/powder/.test(slug)) return "pouch";
  if (/clay|henna|hammam/.test(slug)) return "bowl";
  if (/oil|lotion/.test(slug)) return "bottle";
  return "jar";
}
