import { Container } from "@/components/ui/container";
import { headerNav, type NavItem } from "@/content/navigation";
import { site } from "@/content/site";
import { cx } from "@/lib/cx";
import { CartLink } from "./cart-link";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { NavLink } from "./nav-link";

function HeaderLinks({ items, className }: { items: NavItem[]; className?: string }) {
  return (
    <ul className={cx("hidden gap-5 md:flex lg:gap-8", className)}>
      {items.map((item) => (
        <li key={item.href}>
          <NavLink href={item.href} className="inline-block py-3">
            {item.label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

export function SiteHeader() {
  return (
    <header className="border-b border-line">
      {site.previewNotice && (
        <p className="bg-sand px-5 py-2 text-center text-sm">{site.previewNotice}</p>
      )}
      <Container>
        <nav
          aria-label="Main"
          // Wraps when text is enlarged so much that one row cannot hold it.
          className="grid min-h-16 grid-cols-[1fr_auto_1fr] items-center gap-2 max-[16rem]:flex max-[16rem]:flex-wrap max-[16rem]:justify-between md:min-h-24 md:gap-4"
        >
          <div>
            <div className="md:hidden">
              <MobileMenu items={[...headerNav.start, ...headerNav.end]} />
            </div>
            <HeaderLinks items={headerNav.start} />
          </div>
          <Logo />
          <div className="flex justify-end gap-5 lg:gap-8">
            <HeaderLinks items={headerNav.end} />
            <CartLink />
          </div>
        </nav>
      </Container>
    </header>
  );
}
