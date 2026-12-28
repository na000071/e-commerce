/**
 * Brand-level copy shared across the site.
 * Values marked [PLACEHOLDER] must be replaced with real business information before launch.
 */
export const site = {
  name: "Moroccan Kanz",
  description: "[PLACEHOLDER] Moroccan bath and body care, based in Canada.",
  locale: "en-CA",
  /** Shown on every page while the catalogue is sample data. Set to null at launch. */
  previewNotice: "Preview site: products and prices are samples, and nothing is for sale yet." as
    | string
    | null,
} as const;
