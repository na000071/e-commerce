"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/field";
import type { FormAction } from "@/lib/use-form-action";
import { ActionForm, FormArea, FormSelect, FormText, useFieldError } from "./action-form";
import { keysOf, productStatuses } from "./labels";

export type ProductValues = {
  id?: string;
  name: string;
  slug: string;
  description: string;
  ingredients: string;
  directions: string;
  status: keyof typeof productStatuses;
  isFeatured: boolean;
  categoryId: string;
  variants: SizeValues[];
};

export type SizeValues = {
  id?: string;
  name: string;
  sku: string;
  price: string;
  weight: string;
  isActive: boolean;
  /** Sold sizes stay for the records, so removing one only takes it off sale. */
  wasSold?: boolean;
};

const newSize: SizeValues = { name: "", sku: "", price: "", weight: "", isActive: true };

export function ProductForm({
  product,
  categories,
  action,
}: {
  product?: ProductValues;
  categories: { id: string; name: string }[];
  action: FormAction;
}) {
  return (
    <ActionForm action={action} submitLabel={product ? "Save product" : "Create product"} className="max-w-none">
      {product?.id && <input type="hidden" name="id" value={product.id} />}
      <div className="grid w-full gap-5 md:grid-cols-2">
        <FormText label="Name" name="name" required maxLength={120} defaultValue={product?.name} />
        <FormText
          label="Web address"
          name="slug"
          hint={product ? "Changing it breaks links people have saved." : "Leave it empty to use the name."}
          maxLength={80}
          required={Boolean(product)}
          defaultValue={product?.slug}
        />
        <FormSelect label="Category" name="categoryId" required defaultValue={product?.categoryId ?? ""}>
          <option value="" disabled>
            Choose a category
          </option>
          {categories.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </FormSelect>
        <FormSelect label="Status" name="status" defaultValue={product?.status ?? "DRAFT"}>
          {keysOf(productStatuses).map((status) => (
            <option key={status} value={status}>
              {productStatuses[status]}
            </option>
          ))}
        </FormSelect>
      </div>
      <CheckboxField label="Feature on the homepage" name="isFeatured" defaultChecked={product?.isFeatured} />
      <div className="grid w-full gap-5">
        <FormArea label="Description" name="description" maxLength={5000} defaultValue={product?.description} />
        <FormArea
          label="Ingredients"
          name="ingredients"
          hint="Copy them exactly from the product’s label."
          maxLength={5000}
          defaultValue={product?.ingredients}
        />
        <FormArea label="How to use" name="directions" maxLength={5000} defaultValue={product?.directions} />
      </div>
      <Sizes initial={product?.variants ?? [newSize]} />
    </ActionForm>
  );
}

function Sizes({ initial }: { initial: SizeValues[] }) {
  // Numbered once, so each row keeps what was typed when another is removed.
  const [rows, setRows] = useState(() => initial.map((size, key) => ({ key, size })));
  const [nextKey, setNextKey] = useState(initial.length);
  const error = useFieldError("variants");
  return (
    <fieldset className="w-full">
      <legend>
        <h2 className="text-heading">Sizes and prices</h2>
      </legend>
      <p className="mt-1 text-sm text-brown-soft">Prices are in Canadian dollars, before tax. Stock is changed on the Stock page.</p>
      <ul className="mt-4 grid gap-6">
        {rows.map(({ key, size }, index) => {
          const name = (field: string) => `variants.${index}.${field}`;
          return (
            <li key={key}>
              <fieldset className="border border-line p-4">
                <legend className="px-2 font-medium">Size {index + 1}</legend>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {size.id && <input type="hidden" name={name("id")} value={size.id} />}
                <FormText label="Size name" name={name("name")} required maxLength={60} defaultValue={size.name} />
                <FormText
                  label="SKU"
                  name={name("sku")}
                  required
                  maxLength={60}
                  autoCapitalize="characters"
                  defaultValue={size.sku}
                />
                <FormText
                  label="Price"
                  name={name("priceCents")}
                  required
                  inputMode="decimal"
                  defaultValue={size.price}
                />
                <FormText
                  label="Weight in grams"
                  name={name("weightGrams")}
                  inputMode="numeric"
                  defaultValue={size.weight}
                />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-6">
                  <CheckboxField label="On sale" name={name("isActive")} defaultChecked={size.isActive} />
                  {rows.length > 1 && !size.wasSold && (
                    <button
                      type="button"
                      onClick={() => setRows(rows.filter((row) => row.key !== key))}
                      className="min-h-11 underline underline-offset-4"
                    >
                      Remove size {index + 1}
                    </button>
                  )}
                  {size.wasSold && <p className="text-sm text-brown-soft">Already ordered, so it can’t be removed.</p>}
                </div>
              </fieldset>
            </li>
          );
        })}
      </ul>
      {error && <p className="mt-4 font-medium text-error">{error}</p>}
      <Button
        variant="secondary"
        className="mt-4"
        onClick={() => {
          setRows([...rows, { key: nextKey, size: newSize }]);
          setNextKey(nextKey + 1);
        }}
      >
        Add a size
      </Button>
    </fieldset>
  );
}
