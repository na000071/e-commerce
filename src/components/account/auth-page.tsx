import type { ReactNode } from "react";
import { ArchFrame } from "@/components/ui/arch-frame";
import { Container } from "@/components/ui/container";
import { StarMark } from "@/components/ui/star-mark";

/** Shared layout for signing in, signing up and the pages opened from emails. */
export function AuthPage({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <Container className="grid items-start gap-16 pt-12 pb-20 md:pt-16 md:pb-28 lg:grid-cols-2">
      <div className="w-full max-w-md">
        <h1 className="text-title">{title}</h1>
        {intro && <div className="mt-4 text-lg text-brown-soft">{intro}</div>}
        <div className="mt-8">{children}</div>
      </div>
      <ArchFrame className="mx-auto hidden w-full max-w-sm place-items-center lg:grid">
        <StarMark className="size-40 text-terracotta" strokeWidth="0.5" />
      </ArchFrame>
    </Container>
  );
}

/** Shown instead of a form that could not work, because its email would never arrive. */
export function AccountsClosed() {
  return <p className="border-l-2 border-terracotta pl-4">Creating an account isn’t open yet.</p>;
}
