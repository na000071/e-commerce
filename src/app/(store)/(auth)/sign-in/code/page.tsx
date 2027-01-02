import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/account/auth-page";
import { SignInCodeForm } from "@/components/account/auth-forms";
import { Link } from "@/components/ui/link";
import { safePath } from "@/lib/safe-path";
import { getCurrentUser } from "@/server/auth/session";
import { signInCodeAction } from "../../actions";

export const metadata: Metadata = { title: "Enter your code" };

export default async function SignInCodePage({ searchParams }: PageProps<"/sign-in/code">) {
  const returnTo = safePath((await searchParams).next);
  if (await getCurrentUser()) redirect(returnTo);
  return (
    <AuthPage title="Enter your code" intro={<p>One more step to sign in.</p>}>
      <SignInCodeForm action={signInCodeAction} next={returnTo} />
      <p className="mt-6">
        <Link href={`/sign-in?next=${encodeURIComponent(returnTo)}`} className="underline underline-offset-4">
          Start again
        </Link>
      </p>
    </AuthPage>
  );
}
