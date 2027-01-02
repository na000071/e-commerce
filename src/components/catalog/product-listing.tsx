import { ProductGrid } from "@/components/product/product-card";
import { ButtonLink } from "@/components/ui/button";
import { catalogHref, type CatalogQuery } from "@/lib/catalog-query";
import type { ProductPage } from "@/server/catalog/catalog";
import type { Category } from "@/server/catalog/types";
import { FilterForm } from "./filter-form";
import { FilterToggle } from "./filter-toggle";
import { Pagination } from "./pagination";
import { ResultsSummary } from "./results-summary";

function describeResults({ items, total, firstPosition }: ProductPage): string {
  if (total === 0) return "No products match these filters.";
  if (items.length === total) return `${total} ${total === 1 ? "product" : "products"}`;
  return `Showing ${firstPosition} to ${firstPosition + items.length - 1} of ${total} products`;
}

/** Filters, results and page links shared by the shop and category pages. */
export function ProductListing({
  basePath,
  query,
  results,
  categories,
}: {
  basePath: string;
  /** Only what the visitor chose, without a category fixed by the page itself. */
  query: CatalogQuery;
  results: ProductPage;
  categories?: Category[];
}) {
  const activeCount = [
    query.search,
    query.category,
    query.minCents !== undefined || query.maxCents !== undefined,
    query.inStockOnly,
  ].filter(Boolean).length;
  const currentHref = catalogHref(basePath, query);

  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-[14rem_1fr] md:gap-12 lg:grid-cols-[16rem_1fr] lg:gap-16">
      <FilterToggle activeCount={activeCount}>
        {/* The key refills the fields after Clear or the Back button. */}
        <FilterForm
          key={currentHref}
          action={basePath}
          query={query}
          categories={categories}
          hasFilters={activeCount > 0 || query.sort !== "featured"}
        />
      </FilterToggle>
      <div>
        <ResultsSummary resultKey={currentHref}>{describeResults(results)}</ResultsSummary>
        {results.total === 0 ? (
          <div className="mt-6 bg-sand p-8 md:p-12">
            <p className="max-w-prose">Try a shorter search, a wider price range or another category.</p>
            <ButtonLink href={basePath} variant="secondary" className="mt-6">
              See all products
            </ButtonLink>
          </div>
        ) : (
          <div className="mt-6">
            <ProductGrid products={results.items} headingLevel="h2" className="lg:grid-cols-3" />
          </div>
        )}
        <Pagination
          page={results.page}
          pageCount={results.pageCount}
          hrefFor={(page) => catalogHref(basePath, query, { page })}
        />
      </div>
    </div>
  );
}
