"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import type { ActionResult } from "./action-result";

export type FormAction<Result extends ActionResult = ActionResult> = (
  previous: ActionResult,
  form: FormData,
) => Promise<Result>;

/**
 * Connects a form to a Server Action. Keeps what was typed after a refusal, moves focus to the first
 * problem, and clears the form after success.
 */
export function useFormAction<Result extends ActionResult = ActionResult>(action: FormAction<Result>) {
  const [result, submit, isPending] = useActionState<Result | null, FormData>(action, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (result?.ok) ref.current?.reset();
    else if (result) ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [result]);

  return {
    result,
    isPending,
    fieldError: (name: string) => result?.fields?.[name],
    formProps: {
      ref,
      // Used if the form is sent before the page finishes loading. It keeps passwords out of the
      // web address, where a plain form would put them.
      action: submit,
      onSubmit: (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => submit(form));
      },
    },
  };
}
