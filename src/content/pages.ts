/**
 * Pages waiting for real business content. `needed` lists what the owner must supply.
 * Nothing here may be invented: see docs/conventions.md.
 */
export type PlaceholderPage = { title: string; needed: string[] };

export const placeholderPages: Record<string, PlaceholderPage> = {
  about: {
    title: "About us",
    needed: ["The founder's story", "How and where products are made or sourced", "Photographs"],
  },
  contact: {
    title: "Contact us",
    needed: ["Customer service email", "Phone number and hours, if offered", "Business address"],
  },
  faq: {
    title: "Frequently asked questions",
    needed: ["Common customer questions and approved answers"],
  },
  shipping: {
    title: "Shipping and delivery",
    needed: ["Regions served", "Carriers, delivery times and rates", "Order processing time"],
  },
  returns: {
    title: "Returns and refunds",
    needed: ["Return period and conditions", "Rules for opened products", "Refund method and timing"],
  },
  privacy: {
    title: "Privacy policy",
    needed: ["A policy reviewed by a legal professional", "Privacy contact details"],
  },
  terms: {
    title: "Terms and conditions",
    needed: ["Terms reviewed by a legal professional", "Registered business name"],
  },
};
