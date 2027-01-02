import { toSearchText } from "./search-text";

/** A web address from a name: "Crème à l’argan" becomes "creme-a-l-argan". */
export const toSlug = (name: string) =>
  toSearchText(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
    .replace(/-$/, "");
