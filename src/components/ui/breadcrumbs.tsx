import { Link } from "@/components/ui/link";

export function Breadcrumbs({
  links,
  current,
}: {
  links: { label: string; href: string }[];
  current: string;
}) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-brown-soft">
      <ol className="flex flex-wrap">
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="inline-block py-1 underline underline-offset-4 hover:text-brown">
              {link.label}
            </Link>
            <span aria-hidden="true" className="px-2">
              /
            </span>
          </li>
        ))}
        <li aria-current="page" className="py-1">
          {current}
        </li>
      </ol>
    </nav>
  );
}
