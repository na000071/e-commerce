/** Messages shown after an action. The web address carries only the name, so nobody can write their own. */
const notices = {
  saved: "Saved.",
  created: "Created.",
  deleted: "Deleted.",
  archived: "Archived. It no longer appears in the shop.",
  "image-added": "Picture added.",
  "image-removed": "Picture removed.",
  "image-main": "This is now the main picture.",
  stock: "Stock updated.",
  preparing: "This order is now being prepared.",
  shipped: "Marked as sent, and the customer was emailed.",
  "shipped-no-email": "Marked as sent. The customer could not be emailed.",
  tracking: "Delivery details saved, and the customer was emailed.",
  "tracking-no-email": "Delivery details saved. The customer could not be emailed.",
  delivered: "Marked as delivered.",
  cancelled: "Order cancelled, and the customer was emailed.",
  "cancelled-no-email": "Order cancelled. The customer could not be emailed.",
  refunded: "Refund sent to Stripe.",
  approved: "Review approved. It now appears in the shop.",
  rejected: "Review rejected. It does not appear in the shop.",
} as const;

export type NoticeName = keyof typeof notices;
export type PageNotice = { text: string; key: string };

/** The time makes each address new, so the same message twice in a row is still announced. */
export const withNotice = (path: string, name: NoticeName) => `${path}?notice=${name}&at=${Date.now()}`;

export function readNotice(params: Record<string, string | string[] | undefined>): PageNotice | null {
  const name = String(params.notice);
  if (!Object.hasOwn(notices, name)) return null;
  return { text: notices[name as NoticeName], key: String(params.at) };
}
