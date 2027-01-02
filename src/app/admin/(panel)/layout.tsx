import Link from "next/link";
import { signOutAction } from "@/app/(store)/account/actions";
import { AdminNav } from "@/components/admin/admin-nav";
import { Container } from "@/components/ui/container";
import { site } from "@/content/site";
import { requireAdminUser } from "@/server/auth/session";

/** Every page and action below checks the administrator as well: a layout alone protects nothing. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminUser();
  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only z-10 bg-ivory px-5 py-3 text-brown focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to main content
      </a>
      <header className="bg-brown text-ivory [--focus-ring:var(--color-ivory)]">
        <Container className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 py-3">
          <p className="font-serif text-heading">{site.name} admin</p>
          <div className="flex flex-wrap items-center gap-x-6">
            <p className="hidden text-sm break-all sm:block">{user.email}</p>
            <Link href="/" prefetch={false} className="py-2.5 underline underline-offset-4">
              View shop
            </Link>
            <form action={signOutAction}>
              <button type="submit" className="min-h-11 underline underline-offset-4">
                Sign out
              </button>
            </form>
          </div>
        </Container>
      </header>
      <Container className="grid items-start gap-8 pt-8 pb-20 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-12 lg:pt-12">
        <AdminNav />
        <main id="main" tabIndex={-1} className="min-w-0 outline-none">
          {children}
        </main>
      </Container>
    </div>
  );
}
