import type { Category } from "@/generated/prisma/client";
import type { FormAction } from "@/lib/use-form-action";
import { ActionForm, FormArea, FormText } from "./action-form";

export function CategoryForm({ category, action }: { category?: Category; action: FormAction }) {
  return (
    <ActionForm action={action} submitLabel={category ? "Save category" : "Create category"} className="max-w-xl">
      {category && <input type="hidden" name="id" value={category.id} />}
      <div className="grid w-full gap-5">
        <FormText label="Name" name="name" required maxLength={120} defaultValue={category?.name} />
        <FormText
          label="Web address"
          name="slug"
          hint={category ? "Changing it breaks links people have saved." : "Leave it empty to use the name."}
          maxLength={80}
          required={Boolean(category)}
          defaultValue={category?.slug}
        />
        <FormArea label="Description" name="description" maxLength={500} defaultValue={category?.description} />
        <FormText
          label="Order in lists"
          name="position"
          inputMode="numeric"
          required
          hint="Lower numbers come first."
          defaultValue={category?.position ?? 0}
        />
      </div>
    </ActionForm>
  );
}
