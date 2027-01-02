import Link from "next/link";
import type { ReactNode } from "react";
import { signOutAction } from "@/app/(store)/account/actions";
import { Container } from "@/components/ui/container";
import { getCurrentUser } from "@/server/auth/session";
import { AccountNav } from "./account-nav";

/** Heading and menu shared by every account page. Each page checks who is signed in. */
export async function AccountPage({ title, children }: { title: string; children: ReactNode }) {
  const isAdmin = (await getCurrentUser())?.role === "ADMIN";
  return (
    <Container className="grid items-start gap-10 pt-12 pb-20 md:grid-cols-[12rem_1fr] md:gap-16 md:pt-16 md:pb-28">
      <div className="flex items-start justify-between gap-6 border-b border-line pb-2 md:block md:border-0 md:pb-0">
        <div>
          <AccountNav />
          {isAdmin && (
            <Link href="/admin" prefetch={false} className="inline-block py-2.5 underline underline-offset-4">
              Shop admin
            </Link>
          )}
        </div>
        <form action={signOutAction} className="md:mt-2">
          <button type="submit" className="min-h-11 underline underline-offset-4">
            Sign out
          </button>
        </form>
      </div>
      <div className="min-w-0">
        <h1 className="text-title">{title}</h1>
        <div className="mt-8">{children}</div>
      </div>
    </Container>
  );
}
