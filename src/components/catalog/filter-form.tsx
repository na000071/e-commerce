import Form from "next/form";
import { Button } from "@/components/ui/button";
import { CheckboxField, SelectField, TextField } from "@/components/ui/field";
import { Link } from "@/components/ui/link";
import { sortOptions, type CatalogQuery } from "@/lib/catalog-query";
import type { Category } from "@/server/catalog/types";

const toDollars = (cents: number | undefined) => (cents === undefined ? "" : String(cents / 100));

/** A plain GET form, so every filtered view has its own address. */
export function FilterForm({
  action,
  query,
  categories,
  hasFilters,
}: {
  action: string;
  query: CatalogQuery;
  /** Left out on category pages, where the category is already chosen. */
  categories?: Category[];
  hasFilters: boolean;
}) {
  return (
    <Form action={action} prefetch={false} role="search" aria-label="Products" className="grid gap-6">
      <TextField label="Search" type="search" name="q" defaultValue={query.search} maxLength={80} />
      <SelectField label="Sort by" name="sort" defaultValue={query.sort}>
        {sortOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </SelectField>
      {categories && (
        <SelectField label="Category" name="category" defaultValue={query.category ?? ""}>
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.name}
            </option>
          ))}
        </SelectField>
      )}
      <fieldset>
        <legend className="mb-2 font-medium">Price in CAD</legend>
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="Lowest"
            type="number"
            name="min"
            min={0}
            step="0.01"
            inputMode="decimal"
            defaultValue={toDollars(query.minCents)}
          />
          <TextField
            label="Highest"
            type="number"
            name="max"
            min={0}
            step="0.01"
            inputMode="decimal"
            defaultValue={toDollars(query.maxCents)}
          />
        </div>
      </fieldset>
      <CheckboxField label="In stock only" name="stock" value="in" defaultChecked={query.inStockOnly} />
      <div className="grid gap-2">
        <Button type="submit">Show products</Button>
        {hasFilters && (
          <Link href={action} className="py-2.5 text-center underline underline-offset-4">
            Clear filters
          </Link>
        )}
      </div>
    </Form>
  );
}
