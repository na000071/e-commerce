"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { FormMessage } from "@/components/ui/form-message";
import { Link } from "@/components/ui/link";
import type { ActionResult } from "@/lib/action-result";
import { provinces } from "@/lib/canada";
import type { FormAction } from "@/lib/use-form-action";
import type { SavedAddress } from "@/server/account/addresses";

const linkStyle = "min-h-11 underline underline-offset-4 disabled:opacity-50";

export function AddressList({
  addresses,
  setDefaultAction,
  removeAction,
}: {
  addresses: SavedAddress[];
  setDefaultAction: FormAction;
  removeAction: FormAction;
}) {
  const [result, change, isPending] = useActionState(
    (previous: ActionResult, { action, id }: { action: FormAction; id: string }) => {
      const form = new FormData();
      form.set("id", id);
      return action(previous, form);
    },
    null,
  );

  // The button just used disappears, taking keyboard focus with it, so move focus to the message.
  const message = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result) message.current?.focus();
  }, [result]);

  return (
    <div>
      <div ref={message} tabIndex={-1} className="outline-none">
        <FormMessage result={result} />
      </div>
      {addresses.length === 0 && <p className="mt-4 text-lg">You haven’t saved an address yet.</p>}
      <ul className="mt-4 grid gap-6 sm:grid-cols-2">
        {addresses.map((address) => {
          const label = `${address.fullName}, ${address.line1}`;
          return (
            <li key={address.id} className="flex flex-col border border-line p-6">
              {address.isDefault && <p className="mb-2 text-sm font-medium text-olive">Default address</p>}
              <address className="flex-1 break-words not-italic">
                <strong className="font-medium">{address.fullName}</strong>
                <br />
                {address.line1}
                <br />
                {address.line2 && (
                  <>
                    {address.line2}
                    <br />
                  </>
                )}
                {address.city}, {provinces.find(({ code }) => code === address.region)?.name ?? address.region}
                <br />
                {address.postalCode}
                {address.phone && (
                  <>
                    <br />
                    {address.phone}
                  </>
                )}
              </address>
              <div className="mt-4 flex flex-wrap items-center gap-x-6">
                <Link href={`/account/addresses/${address.id}`} className="py-2.5 underline underline-offset-4">
                  Edit<span className="sr-only"> {label}</span>
                </Link>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => startTransition(() => change({ action: removeAction, id: address.id }))}
                  className={linkStyle}
                >
                  Remove<span className="sr-only"> {label}</span>
                </button>
                {!address.isDefault && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => startTransition(() => change({ action: setDefaultAction, id: address.id }))}
                    className={linkStyle}
                  >
                    Make default<span className="sr-only">: {label}</span>
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
