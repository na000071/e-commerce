"use client";

import type { SetUpResult, TwoStepSetUp } from "@/app/admin/(access)/actions";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form-message";
import { PasswordField } from "@/components/ui/password-field";
import { useFormAction, type FormAction } from "@/lib/use-form-action";
import { ActionForm, FormText } from "./action-form";

export function TwoStepSetUpForm({ start, confirm }: { start: FormAction<SetUpResult>; confirm: FormAction }) {
  const { formProps, fieldError, isPending, result } = useFormAction(start);
  if (result?.setUp) return <Steps setUp={result.setUp} confirm={confirm} />;
  return (
    <form {...formProps} className="grid justify-items-start gap-5">
      <div className="w-full">
        <PasswordField
          label="Your password"
          name="password"
          autoComplete="current-password"
          error={fieldError("password")}
        />
      </div>
      <Button type="submit" disabled={isPending}>
        {isPending ? "One moment…" : "Start"}
      </Button>
      <FormMessage result={result} />
    </form>
  );
}

function Steps({ setUp, confirm }: { setUp: TwoStepSetUp; confirm: FormAction }) {
  return (
    <ol className="grid gap-10">
      <li>
        <h2 className="text-heading">1. Scan this with your app</h2>
        <svg
          viewBox={`0 0 ${setUp.size} ${setUp.size}`}
          role="img"
          aria-label="QR code for your authenticator app"
          shapeRendering="crispEdges"
          className="mt-4 size-56 bg-[white]"
        >
          <path d={setUp.qrPath} fill="black" />
        </svg>
        <p className="mt-4">
          Can’t scan it? Type this key into the app instead:
          <code className="mt-1 block font-medium break-all">{setUp.secret}</code>
        </p>
      </li>
      <li>
        <h2 className="text-heading">2. Keep these backup codes</h2>
        <p className="mt-2">
          Write them down and store them somewhere safe. Each one works once if you lose your phone. They are not shown
          again.
        </p>
        <ul className="mt-4 grid grid-cols-2 gap-2 bg-sand p-5">
          {setUp.backupCodes.map((code) => (
            <li key={code}>
              <code>{code}</code>
            </li>
          ))}
        </ul>
      </li>
      <li>
        <h2 className="mb-4 text-heading">3. Enter the code from the app</h2>
        <ActionForm action={confirm} submitLabel="Finish">
          <FormText label="Six-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" required />
        </ActionForm>
      </li>
    </ol>
  );
}
