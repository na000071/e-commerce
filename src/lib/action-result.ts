/** What a form action tells the page. Null before the first attempt. */
export type ActionResult = {
  ok: boolean;
  message: string;
  /** Problems by form field. */
  fields?: Record<string, string>;
} | null;
