import { useId, type ComponentProps, type ReactNode } from "react";
import { cx } from "@/lib/cx";

type FieldText = { label: string; hint?: string; error?: string };

const control =
  "min-h-12 w-full border bg-ivory px-4 py-2.5 disabled:cursor-not-allowed disabled:opacity-50";

/** Links a control to its hint and error so screen readers announce them. */
function useField({ hint, error }: FieldText, givenId?: string) {
  const generatedId = useId();
  const id = givenId ?? generatedId;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return {
    hintId,
    errorId,
    controlProps: {
      id,
      "aria-invalid": error ? true : undefined,
      "aria-describedby": cx(hint && hintId, error && errorId) || undefined,
    },
    controlClass: cx(control, error ? "border-error" : "border-control"),
  };
}

function FieldLayout({
  label,
  hint,
  error,
  htmlFor,
  hintId,
  errorId,
  children,
}: FieldText & { htmlFor: string; hintId: string; errorId: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 content-start gap-1.5">
      <label htmlFor={htmlFor} className="font-medium">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-sm text-brown-soft">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={errorId} className="text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: ComponentProps<"input"> & FieldText) {
  const text = { label, hint, error };
  const { hintId, errorId, controlProps, controlClass } = useField(text, id);
  return (
    <FieldLayout {...text} htmlFor={controlProps.id} hintId={hintId} errorId={errorId}>
      <input {...props} {...controlProps} className={cx(controlClass, className)} />
    </FieldLayout>
  );
}

export function SelectField({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: ComponentProps<"select"> & FieldText) {
  const text = { label, hint, error };
  const { hintId, errorId, controlProps, controlClass } = useField(text, id);
  return (
    <FieldLayout {...text} htmlFor={controlProps.id} hintId={hintId} errorId={errorId}>
      <select {...props} {...controlProps} className={cx(controlClass, className)} />
    </FieldLayout>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: ComponentProps<"textarea"> & FieldText) {
  const text = { label, hint, error };
  const { hintId, errorId, controlProps, controlClass } = useField(text, id);
  return (
    <FieldLayout {...text} htmlFor={controlProps.id} hintId={hintId} errorId={errorId}>
      <textarea rows={5} {...props} {...controlProps} className={cx(controlClass, className)} />
    </FieldLayout>
  );
}

export function CheckboxField({ label, ...props }: ComponentProps<"input"> & { label: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input type="checkbox" className="size-5 accent-olive" {...props} />
      {label}
    </label>
  );
}
