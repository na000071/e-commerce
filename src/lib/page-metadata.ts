import type { Metadata } from "next";
import { site } from "@/content/site";

const maxDescription = 160;

/** Search results cut long descriptions, so this ends at a whole word instead. */
export function shorten(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= maxDescription) return line;
  return `${line.slice(0, maxDescription).replace(/\s+\S*$/, "")}…`;
}

/** What search engines and shared links show for a page. */
export function pageMetadata({
  title,
  description,
  path,
  image,
}: {
  /** Left out on the homepage, which uses the brand name alone. */
  title?: string;
  description?: string;
  /** The page's one preferred address, so copies with filters do not compete with it. */
  path: string;
  image?: { src: string; alt: string };
}): Metadata {
  const summary = shorten(description || site.description);
  return {
    // An undefined title would hide the default one instead of using it.
    ...(title && { title }),
    description: summary,
    alternates: { canonical: path },
    openGraph: {
      title: title ?? site.name,
      description: summary,
      url: path,
      siteName: site.name,
      locale: site.locale.replace("-", "_"),
      type: "website",
      images: image
        ? { url: image.src, alt: image.alt }
        : { url: "/sharing.png", width: 1200, height: 630, alt: site.name },
    },
    twitter: { card: "summary_large_image" },
  };
}

/** Customers' own pages, which have no place in search results. */
export const privatePage: Metadata = { robots: { index: false, follow: false } };
