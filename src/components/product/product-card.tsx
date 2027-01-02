import { Link } from "@/components/ui/link";
import { formatMoney } from "@/lib/money";
import type { ProductSummary } from "@/server/catalog/types";
import { ProductMedia, toPictures } from "./product-media";

export function ProductCard({
  product,
  headingLevel: Heading,
}: {
  product: ProductSummary;
  headingLevel: "h2" | "h3";
}) {
  const price = formatMoney(product.fromPriceCents);
  const [picture] = toPictures(product, product.image ? [product.image] : []);
  return (
    <article className="group relative">
      {picture && (
        <ProductMedia
          picture={picture}
          decorative
          sizes="(min-width: 1024px) 22rem, 50vw"
          className="transition-colors group-hover:bg-line"
        />
      )}
      <Heading className="mt-4 text-lg leading-snug">
        {/* The link covers the whole card but is announced once, by name. */}
        <Link
          href={`/products/${product.slug}`}
          className="decoration-terracotta underline-offset-4 group-hover:underline after:absolute after:inset-0"
        >
          {product.name}
        </Link>
      </Heading>
      <p className="mt-1 text-brown-soft">
        {product.hasSeveralPrices ? `From ${price}` : price}
        {!product.isAvailable && (
          <span className="block font-medium text-terracotta-dark">Out of stock</span>
        )}
      </p>
    </article>
  );
}

export function ProductGrid({
  products,
  headingLevel,
  className = "lg:grid-cols-4",
}: {
  products: ProductSummary[];
  headingLevel: "h2" | "h3";
  className?: string;
}) {
  return (
    <ul className={`grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 md:gap-y-14 ${className}`}>
      {products.map((product) => (
        <li key={product.slug}>
          <ProductCard product={product} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  );
}
