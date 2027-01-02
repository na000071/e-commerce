"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { Link } from "@/components/ui/link";
import { PasswordField } from "@/components/ui/password-field";
import { minPasswordLength } from "@/lib/password-rules";
import { useFormAction, type FormAction } from "@/lib/use-form-action";

const passwordHint = `At least ${minPasswordLength} characters. A few unrelated words work well.`;

function AuthForm({
  form,
  submitLabel,
  children,
}: {
  form: ReturnType<typeof useFormAction>;
  submitLabel: string;
  children?: ReactNode;
}) {
  return (
    <form {...form.formProps} className="grid gap-5">
      {children}
      <Button type="submit" disabled={form.isPending} className="mt-1">
        {form.isPending ? "One moment…" : submitLabel}
      </Button>
      <FormMessage result={form.result} />
    </form>
  );
}

/** What to do next, in place of the form once its email is on the way. */
function EmailSent({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="border-l-2 border-terracotta pl-4 text-lg">
      {children}
    </div>
  );
}

export function SignInForm({ action, next }: { action: FormAction; next: string }) {
  const form = useFormAction(action);
  return (
    <AuthForm form={form} submitLabel="Sign in">
      <input type="hidden" name="next" value={next} />
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={form.fieldError("email")}
      />
      <PasswordField
        label="Password"
        name="password"
        autoComplete="current-password"
        error={form.fieldError("password")}
      />
    </AuthForm>
  );
}

export function SignInCodeForm({ action, next }: { action: FormAction; next: string }) {
  const form = useFormAction(action);
  return (
    <AuthForm form={form} submitLabel="Continue">
      <input type="hidden" name="next" value={next} />
      <TextField
        label="Code"
        name="code"
        autoComplete="one-time-code"
        autoCapitalize="none"
        spellCheck={false}
        hint="Six digits from your authenticator app, or one of your backup codes."
        required
        error={form.fieldError("code")}
      />
    </AuthForm>
  );
}

export function SignUpForm({ action }: { action: FormAction }) {
  const form = useFormAction(action);
  if (form.result?.ok) return <EmailSent>{form.result.message}</EmailSent>;
  return (
    <AuthForm form={form} submitLabel="Create account">
      <TextField label="Name" name="name" autoComplete="name" required error={form.fieldError("name")} />
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={form.fieldError("email")}
      />
      <PasswordField
        label="Password"
        name="password"
        autoComplete="new-password"
        hint={passwordHint}
        error={form.fieldError("password")}
      />
    </AuthForm>
  );
}

export function ForgotPasswordForm({ action }: { action: FormAction }) {
  const form = useFormAction(action);
  if (form.result?.ok) return <EmailSent>{form.result.message}</EmailSent>;
  return (
    <AuthForm form={form} submitLabel="Email me a link">
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={form.fieldError("email")}
      />
    </AuthForm>
  );
}

export function ResetPasswordForm({ action, token }: { action: FormAction; token: string }) {
  const form = useFormAction(action);
  return (
    <>
      <AuthForm form={form} submitLabel="Save new password">
        <input type="hidden" name="token" value={token} />
        <PasswordField
          label="New password"
          name="newPassword"
          autoComplete="new-password"
          hint={passwordHint}
          error={form.fieldError("newPassword")}
        />
      </AuthForm>
      <p className="mt-6">
        <Link href="/forgot-password" className="underline underline-offset-4">
          Ask for a new link
        </Link>
      </p>
    </>
  );
}

/** A button rather than confirming on arrival, because email scanners open links by themselves. */
export function ConfirmEmailForm({ action, token }: { action: FormAction; token: string }) {
  const form = useFormAction(action);
  return (
    <AuthForm form={form} submitLabel="Confirm my email">
      <input type="hidden" name="token" value={token} />
    </AuthForm>
  );
}
