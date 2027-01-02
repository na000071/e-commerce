/**
 * Brand-level copy shared across the site.
 * Values marked [PLACEHOLDER] must be replaced with real business information before launch.
 */
export const site = {
  name: "Moroccan Kanz",
  description: "[PLACEHOLDER] Moroccan bath and body care, based in Canada.",
  locale: "en-CA",
  notFoundTitle: "Page not found",
  /** Shown on every page while the catalogue is sample data. Set to null at launch. */
  previewNotice: "Preview site: products, prices and delivery rates are samples, and nothing is for sale yet." as
    | string
    | null,
} as const;

/** Search engines may list the site once the preview notice is gone. */
export const isOpenToSearch = site.previewNotice === null;
