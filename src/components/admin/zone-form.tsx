"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/field";
import { provinces } from "@/lib/canada";
import type { FormAction } from "@/lib/use-form-action";
import { ActionForm, FormText, useFieldError } from "./action-form";

export type RateValues = {
  id?: string;
  name: string;
  price: string;
  freeOver: string;
  minDays: string;
  maxDays: string;
  isActive: boolean;
};

const newRate: RateValues = { name: "", price: "", freeOver: "", minDays: "", maxDays: "", isActive: true };

export function ZoneForm({
  zone,
  action,
}: {
  zone?: { id: string; name: string; regions: string[]; rates: RateValues[] };
  action: FormAction;
}) {
  return (
    <ActionForm action={action} submitLabel={zone ? "Save area" : "Create area"} className="max-w-none">
      {zone && <input type="hidden" name="id" value={zone.id} />}
      <div className="w-full max-w-md">
        <FormText label="Area name" name="name" required maxLength={60} hint="Only you see this." defaultValue={zone?.name} />
      </div>
      <Provinces chosen={zone?.regions ?? []} />
      <Rates initial={zone?.rates ?? [newRate]} />
    </ActionForm>
  );
}

function Provinces({ chosen }: { chosen: string[] }) {
  const error = useFieldError("regions");
  return (
    <fieldset aria-describedby={error ? "regions-error" : undefined}>
      <legend>
        <h2 className="text-heading">Provinces and territories</h2>
      </legend>
      <p className="mt-1 text-sm text-brown-soft">Choose none to cover everywhere no other area names.</p>
      <div className="mt-3 grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
        {provinces.map(({ code, name }) => (
          <CheckboxField key={code} label={name} name="regions" value={code} defaultChecked={chosen.includes(code)} />
        ))}
      </div>
      {error && (
        <p id="regions-error" className="mt-2 font-medium text-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function Rates({ initial }: { initial: RateValues[] }) {
  // Numbered once, so each row keeps what was typed when another is removed.
  const [rows, setRows] = useState(() => initial.map((rate, key) => ({ key, rate })));
  const [nextKey, setNextKey] = useState(initial.length);
  return (
    <fieldset className="w-full">
      <legend>
        <h2 className="text-heading">Delivery methods</h2>
      </legend>
      <p className="mt-1 text-sm text-brown-soft">
        What customers can choose at checkout. With none switched on, this area cannot order.
      </p>
      <ul className="mt-4 grid gap-6">
        {rows.map(({ key, rate }, index) => {
          const name = (field: string) => `rates.${index}.${field}`;
          return (
            <li key={key}>
              <fieldset className="border border-line p-4">
                <legend className="px-2 font-medium">Method {index + 1}</legend>
                {rate.id && <input type="hidden" name={name("id")} value={rate.id} />}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  <FormText label="Method name" name={name("name")} required maxLength={60} defaultValue={rate.name} />
                  <FormText label="Price" name={name("priceCents")} required inputMode="decimal" defaultValue={rate.price} />
                  <FormText
                    label="Free from this subtotal (optional)"
                    name={name("freeOverCents")}
                    inputMode="decimal"
                    defaultValue={rate.freeOver}
                  />
                  <FormText
                    label="Fastest, in days (optional)"
                    name={name("minDays")}
                    inputMode="numeric"
                    defaultValue={rate.minDays}
                  />
                  <FormText
                    label="Slowest, in days (optional)"
                    name={name("maxDays")}
                    inputMode="numeric"
                    defaultValue={rate.maxDays}
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-6">
                  <CheckboxField label="Switched on" name={name("isActive")} defaultChecked={rate.isActive} />
                  <button
                    type="button"
                    onClick={() => setRows(rows.filter((row) => row.key !== key))}
                    className="min-h-11 underline underline-offset-4"
                  >
                    Remove method {index + 1}
                  </button>
                </div>
              </fieldset>
            </li>
          );
        })}
      </ul>
      <Button
        variant="secondary"
        className="mt-4"
        onClick={() => {
          setRows([...rows, { key: nextKey, rate: newRate }]);
          setNextKey(nextKey + 1);
        }}
      >
        Add a method
      </Button>
    </fieldset>
  );
}
