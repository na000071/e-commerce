import { Container } from "@/components/ui/container";
import { Link } from "@/components/ui/link";
import { footerNav } from "@/content/navigation";
import { site } from "@/content/site";

export function SiteFooter() {
  return (
    <footer className="bg-brown text-sand [--focus-ring:var(--color-ivory)]">
      <Container className="py-16 md:py-20">
        <div className="grid gap-12 md:grid-cols-[2fr_3fr]">
          <div>
            <p className="font-serif text-title text-ivory">{site.name}</p>
            <p className="mt-4 max-w-xs">{site.description}</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">
            {footerNav.map((group) => (
              <div key={group.title}>
                <h2 className="text-lg text-ivory">{group.title}</h2>
                <ul className="mt-3">
                  {group.items.map((item) => (
                    <li key={item.href}>
                      <Link href={item.href} className="inline-block py-1.5 underline-offset-4 hover:underline">
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <p className="mt-16 text-sm">
          © {new Date().getFullYear()} {site.name}
        </p>
      </Container>
    </footer>
  );
}
