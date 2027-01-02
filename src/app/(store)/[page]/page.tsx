import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { placeholderPages } from "@/content/pages";
import { site } from "@/content/site";
import { pageMetadata } from "@/lib/page-metadata";

/** hasOwn, so addresses such as /constructor are not mistaken for pages. */
function findPage(page: string) {
  return Object.hasOwn(placeholderPages, page) ? placeholderPages[page] : undefined;
}

export async function generateMetadata({ params }: PageProps<"/[page]">): Promise<Metadata> {
  const { page } = await params;
  const content = findPage(page);
  return content ? pageMetadata({ title: content.title, path: `/${page}` }) : { title: site.notFoundTitle };
}

export default async function InfoPage({ params }: PageProps<"/[page]">) {
  const content = findPage((await params).page);
  if (!content) notFound();

  return (
    <Container className="py-16 md:py-24">
      <h1 className="text-title">{content.title}</h1>
      <div className="mt-10 max-w-prose border-l-2 border-terracotta pl-6">
        <p className="font-medium">[PLACEHOLDER] This page still needs:</p>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          {content.needed.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </Container>
  );
}
