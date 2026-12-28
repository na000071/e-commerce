import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { placeholderPages } from "@/content/pages";

// Any address not listed in placeholderPages is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(placeholderPages).map((page) => ({ page }));
}

export async function generateMetadata({ params }: PageProps<"/[page]">): Promise<Metadata> {
  return { title: placeholderPages[(await params).page]?.title };
}

export default async function InfoPage({ params }: PageProps<"/[page]">) {
  const content = placeholderPages[(await params).page];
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
