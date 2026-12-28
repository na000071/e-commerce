"use client";

import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

/** Shown inside the normal header and footer when a page fails to load. */
export default function StoreError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Container className="py-24 md:py-32">
      <h1 className="text-title">This page didn’t load</h1>
      <p className="mt-4 max-w-prose text-brown-soft">
        Something went wrong on our side. Please try again in a moment.
      </p>
      <Button onClick={() => retry()} className="mt-8">
        Try again
      </Button>
    </Container>
  );
}
