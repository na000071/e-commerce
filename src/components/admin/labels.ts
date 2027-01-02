import type { MovementReason, OrderStatus, ProductStatus, ReviewStatus } from "@/generated/prisma/enums";

/** Plain names for what the database stores. */
export const productStatuses: Record<ProductStatus, string> = {
  DRAFT: "Draft",
  ACTIVE: "In the shop",
  ARCHIVED: "Archived",
};

export const orderStatuses: Record<OrderStatus, string> = {
  PAID: "To prepare",
  PROCESSING: "Being prepared",
  SHIPPED: "On its way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const reviewStatuses: Record<ReviewStatus, string> = {
  PENDING: "Waiting",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

export const movementReasons: Record<MovementReason, string> = {
  INITIAL: "First count",
  RESTOCK: "New stock",
  CORRECTION: "Correction",
  DAMAGE: "Damaged or lost",
  SALE: "Sold",
  RETURN: "Returned",
};

export const keysOf = <Key extends string>(labels: Record<Key, string>) => Object.keys(labels) as Key[];
