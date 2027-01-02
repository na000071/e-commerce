"use client";

import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { useFormAction, type FormAction } from "@/lib/use-form-action";

export function ReviewForm({ slug, action }: { slug: string; action: FormAction }) {
  const { formProps, fieldError, isPending, result } = useFormAction(action);
  return (
    <form {...formProps} className="mt-10 grid max-w-xl justify-items-start gap-5">
      <h3 className="text-heading">Write a review</h3>
      <p>It appears with your first name once the shop has read it.</p>
      <input type="hidden" name="slug" value={slug} />
      <SelectField label="Rating" name="rating" required defaultValue="" error={fieldError("rating")}>
        <option value="" disabled>
          Choose
        </option>
        {["5, excellent", "4, good", "3, fine", "2, poor", "1, bad"].map((label) => (
          <option key={label} value={label[0]}>
            {label}
          </option>
        ))}
      </SelectField>
      <div className="grid w-full gap-5">
        <TextField label="Title (optional)" name="title" maxLength={80} error={fieldError("title")} />
        <TextAreaField label="Your review" name="body" required maxLength={2000} error={fieldError("body")} />
      </div>
      <Button type="submit" disabled={isPending}>
        {isPending ? "One moment…" : "Send review"}
      </Button>
      <FormMessage result={result} />
    </form>
  );
}
