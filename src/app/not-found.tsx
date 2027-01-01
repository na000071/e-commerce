import type { Metadata } from "next";
import { StoreShell } from "@/components/layout/store-shell";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { site } from "@/content/site";

export const metadata: Metadata = { title: site.notFoundTitle };

export default function NotFound() {
  return (
    <StoreShell>
      <Container className="py-24 md:py-32">
        <h1 className="text-title">We can’t find that page</h1>
        <p className="mt-4 max-w-prose text-brown-soft">
          The link may be out of date, or the address may have a typing mistake.
        </p>
        <ButtonLink href="/" className="mt-8">
          Go to the homepage
        </ButtonLink>
      </Container>
    </StoreShell>
  );
}
