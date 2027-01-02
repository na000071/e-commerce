"use client";

import { createContext, useContext, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { cx } from "@/lib/cx";
import { useFormAction, type FormAction } from "@/lib/use-form-action";

const FieldErrors = createContext<(name: string) => string | undefined>(() => undefined);

/** A form for one administrator action. Fields inside it show their own problems. */
export function ActionForm({
  action,
  submitLabel,
  variant = "primary",
  confirm,
  className = "max-w-xl",
  children,
}: {
  action: FormAction;
  submitLabel: string;
  variant?: ComponentProps<typeof Button>["variant"];
  /** A question to answer first, for changes that cannot be undone. */
  confirm?: string;
  className?: string;
  children?: ReactNode;
}) {
  const { formProps, fieldError, isPending, result } = useFormAction(action);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (confirm && !window.confirm(confirm)) event.preventDefault();
    else formProps.onSubmit(event);
  };
  return (
    <FieldErrors value={fieldError}>
      <form {...formProps} onSubmit={onSubmit} className={cx("grid w-full grid-cols-1 content-start gap-5", className)}>
        {children}
        <Button type="submit" variant={variant} disabled={isPending} className="justify-self-start">
          {isPending ? "One moment…" : submitLabel}
        </Button>
        {result && !result.ok && <FormMessage result={result} />}
      </form>
    </FieldErrors>
  );
}

/** Use errorName when the server calls the value something else. */
type Extra = { errorName?: string };

export function useFieldError(name = "") {
  return useContext(FieldErrors)(name);
}

export function FormText({ errorName, ...props }: ComponentProps<typeof TextField> & Extra) {
  return <TextField {...props} error={useFieldError(errorName ?? props.name)} />;
}

export function FormSelect({ errorName, ...props }: ComponentProps<typeof SelectField> & Extra) {
  return <SelectField {...props} error={useFieldError(errorName ?? props.name)} />;
}

export function FormArea({ errorName, ...props }: ComponentProps<typeof TextAreaField> & Extra) {
  return <TextAreaField {...props} error={useFieldError(errorName ?? props.name)} />;
}
