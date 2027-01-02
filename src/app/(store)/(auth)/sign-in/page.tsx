import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/account/auth-page";
import { SignInForm } from "@/components/account/auth-forms";
import { Link } from "@/components/ui/link";
import { safePath } from "@/lib/safe-path";
import { getCurrentUser } from "@/server/auth/session";
import { signInAction } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

const notices = new Map([
  ["confirmed", "Your email is confirmed. You can sign in now."],
  ["password-changed", "Your password is changed. Sign in with the new one."],
]);

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const { next, notice } = await searchParams;
  const returnTo = safePath(next);
  if (await getCurrentUser()) redirect(returnTo);
  const message = notices.get(String(notice));

  return (
    <AuthPage
      title="Sign in"
      intro={
        <p>
          New here?{" "}
          <Link href="/sign-up" className="text-brown underline underline-offset-4">
            Create an account
          </Link>
        </p>
      }
    >
      {message && (
        <p role="status" className="mb-6 border-l-2 border-olive pl-4 font-medium text-olive">
          {message}
        </p>
      )}
      <SignInForm action={signInAction} next={returnTo} />
      <p className="mt-6">
        <Link href="/forgot-password" className="underline underline-offset-4">
          Forgot your password?
        </Link>
      </p>
    </AuthPage>
  );
}
