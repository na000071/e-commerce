export type NavItem = { label: string; href: string };

/** The header places these on either side of the logo. */
export const headerNav: { start: NavItem[]; end: NavItem[] } = {
  start: [
    { label: "Shop", href: "/shop" },
    { label: "About us", href: "/about" },
    { label: "FAQ", href: "/faq" },
  ],
  end: [
    { label: "Contact us", href: "/contact" },
    { label: "Account", href: "/account" },
  ],
};

export const footerNav: { title: string; items: NavItem[] }[] = [
  {
    title: "Explore",
    items: [
      { label: "Shop", href: "/shop" },
      { label: "About us", href: "/about" },
    ],
  },
  {
    title: "Help",
    items: [
      { label: "FAQ", href: "/faq" },
      { label: "Contact us", href: "/contact" },
      { label: "Shipping and delivery", href: "/shipping" },
      { label: "Returns and refunds", href: "/returns" },
    ],
  },
  {
    title: "Legal",
    items: [
      { label: "Privacy policy", href: "/privacy" },
      { label: "Terms and conditions", href: "/terms" },
    ],
  },
];
