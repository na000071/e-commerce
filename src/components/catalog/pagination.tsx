import { Link } from "@/components/ui/link";

const linkClass = "inline-flex min-h-11 min-w-11 items-center justify-center px-3";

export function Pagination({
  page,
  pageCount,
  hrefFor,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
}) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-16 border-t border-line pt-6">
      <ul className="flex flex-wrap items-center gap-1">
        {page > 1 && (
          <li>
            <Link href={hrefFor(page - 1)} className={`${linkClass} underline underline-offset-4`}>
              Previous
            </Link>
          </li>
        )}
        {Array.from({ length: pageCount }, (_, index) => index + 1).map((number) => (
          <li key={number}>
            <Link
              href={hrefFor(number)}
              aria-label={`Page ${number}`}
              aria-current={number === page ? "page" : undefined}
              className={`${linkClass} hover:bg-sand aria-[current=page]:bg-brown aria-[current=page]:text-ivory forced-colors:aria-[current=page]:border-2`}
            >
              {number}
            </Link>
          </li>
        ))}
        {page < pageCount && (
          <li>
            <Link href={hrefFor(page + 1)} className={`${linkClass} underline underline-offset-4`}>
              Next
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
}
