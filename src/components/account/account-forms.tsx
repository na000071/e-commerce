"use client";

import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { PasswordField } from "@/components/ui/password-field";
import { minPasswordLength } from "@/lib/password-rules";
import { useFormAction, type FormAction } from "@/lib/use-form-action";

export function NameForm({ name, action }: { name: string; action: FormAction }) {
  const { formProps, fieldError, isPending, result } = useFormAction(action);
  return (
    <form {...formProps} className="grid justify-items-start gap-5">
      <div className="w-full">
        <TextField
          label="Name"
          name="name"
          autoComplete="name"
          defaultValue={name}
          required
          error={fieldError("name")}
        />
      </div>
      <Button type="submit" variant="secondary" disabled={isPending}>
        Save name
      </Button>
      <FormMessage result={result} />
    </form>
  );
}

export function ChangePasswordForm({ email, action }: { email: string; action: FormAction }) {
  const { formProps, fieldError, isPending, result } = useFormAction(action);
  return (
    <form {...formProps} className="grid justify-items-start gap-5">
      {/* Tells password managers which account this is. */}
      <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
      <div className="w-full">
        <PasswordField
          label="Current password"
          name="currentPassword"
          autoComplete="current-password"
          error={fieldError("currentPassword")}
        />
      </div>
      <div className="w-full">
        <PasswordField
          label="New password"
          name="newPassword"
          autoComplete="new-password"
          hint={`At least ${minPasswordLength} characters.`}
          error={fieldError("newPassword")}
        />
      </div>
      <Button type="submit" variant="secondary" disabled={isPending}>
        Change password
      </Button>
      <FormMessage result={result} />
    </form>
  );
}
