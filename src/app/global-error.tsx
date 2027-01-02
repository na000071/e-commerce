"use client";

import { Button } from "@/components/ui/button";
import { site } from "@/content/site";
import "./globals.css";

/** The last resort, when even the header and footer cannot be shown. It needs nothing but this file. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang={site.locale}>
      <body>
        <title>{`Something went wrong | ${site.name}`}</title>
        <main className="mx-auto max-w-2xl px-5 py-24">
          <p className="font-serif text-xl">{site.name}</p>
          <h1 className="mt-10 text-title">This page didn’t load</h1>
          <p className="mt-4 text-brown-soft">Something went wrong on our side. Please try again in a moment.</p>
          <Button onClick={() => retry()} className="mt-8">
            Try again
          </Button>
        </main>
      </body>
    </html>
  );
}
