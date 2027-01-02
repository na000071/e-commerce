import { ProductGrid } from "@/components/product/product-card";
import { placeholderShape } from "@/components/product/placeholder-shape";
import { Vessel } from "@/components/product/vessel";
import { ArchFrame } from "@/components/ui/arch-frame";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Link } from "@/components/ui/link";
import { SectionHeading } from "@/components/ui/section-heading";
import { StructuredData } from "@/components/ui/structured-data";
import { home } from "@/content/home";
import { env } from "@/env";
import { pageMetadata } from "@/lib/page-metadata";
import { shopData } from "@/lib/structured-data";
import { listCategories, listFeaturedProducts } from "@/server/catalog/catalog";

export const metadata = pageMetadata({ path: "/" });

// Always current, so product changes appear at once.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [categories, featured] = await Promise.all([listCategories(), listFeaturedProducts()]);

  return (
    <>
      <StructuredData data={shopData(env.SITE_URL)} />
      <section className="bg-olive text-ivory [--focus-ring:var(--color-ivory)]">
        <Container className="grid gap-12 pt-14 md:grid-cols-[3fr_2fr] md:gap-16 md:pt-20">
          <div className="self-center md:pb-20">
            <h1 className="max-w-[12ch] text-display">{home.hero.title}</h1>
            <p className="mt-6 max-w-md text-lg">{home.hero.text}</p>
            <ButtonLink href="/shop" variant="light" className="mt-9">
              {home.hero.action}
            </ButtonLink>
          </div>
          {/* [PLACEHOLDER] Replace the drawings with the main brand photograph. */}
          <ArchFrame className="mx-auto w-4/5 max-w-sm self-end md:w-full">
            <Vessel shape="bottle" alt="" className="absolute bottom-[4%] left-[6%] w-[62%]" />
            <Vessel shape="jar" alt="" className="absolute right-[7%] -bottom-[1%] w-[56%]" />
          </ArchFrame>
        </Container>
      </section>

      <Container className="py-20 md:py-28">
        <p className="max-w-4xl font-serif text-title text-balance">{home.introduction}</p>
      </Container>

      <section>
        <Container>
          <h2 className="text-title">Shop by category</h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-3 md:gap-6">
            {categories.map((category) => (
              <li
                key={category.slug}
                className="group relative grid grid-cols-[2fr_3fr] items-center gap-4 bg-sand p-5 transition-colors hover:bg-line md:grid-cols-1 md:content-start md:p-8"
              >
                <Vessel shape={placeholderShape(category.slug)} alt="" className="mx-auto w-full max-w-52" />
                <div>
                  <h3 className="text-heading">
                    <Link
                      href={`/categories/${category.slug}`}
                      className="decoration-terracotta underline-offset-4 group-hover:underline after:absolute after:inset-0"
                    >
                      {category.name}
                    </Link>
                  </h3>
                  <p className="mt-2">{category.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <Container className="py-20 md:py-28">
        <section>
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-title">Featured products</h2>
            <Link href="/shop" className="py-2 underline decoration-terracotta underline-offset-8">
              See all products
            </Link>
          </div>
          <ProductGrid products={featured} headingLevel="h3" />
        </section>
      </Container>

      <section className="bg-sand py-20 md:py-28">
        <Container>
          <SectionHeading title={home.ritual.title}>{home.ritual.text}</SectionHeading>
          <ol className="mt-12 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
            {home.ritual.steps.map((step, index) => (
              <li key={step.name} className="border-t border-brown pt-4">
                <h3 className="text-heading">
                  {index + 1}. {step.name}
                </h3>
                <p className="mt-2">{step.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <Container className="py-20 md:py-28">
        <section className="max-w-2xl">
          <SectionHeading title={home.story.title}>{home.story.text}</SectionHeading>
          <ButtonLink href="/about" variant="secondary" className="mt-8">
            {home.story.action}
          </ButtonLink>
        </section>
      </Container>
    </>
  );
}
