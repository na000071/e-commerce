import { Container } from "@/components/ui/container";
import { headerNav, type NavItem } from "@/content/navigation";
import { site } from "@/content/site";
import { cx } from "@/lib/cx";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { NavLink } from "./nav-link";

function HeaderLinks({ items, className }: { items: NavItem[]; className?: string }) {
  return (
    <ul className={cx("hidden gap-8 md:flex", className)}>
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
          className="grid min-h-16 grid-cols-[1fr_auto_1fr] items-center gap-4 md:min-h-24"
        >
          <div>
            <div className="md:hidden">
              <MobileMenu items={[...headerNav.start, ...headerNav.end]} />
            </div>
            <HeaderLinks items={headerNav.start} />
          </div>
          <Logo />
          <HeaderLinks items={headerNav.end} className="justify-end" />
        </nav>
      </Container>
    </header>
  );
}
