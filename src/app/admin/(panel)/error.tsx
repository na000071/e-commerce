"use client";

import { Button } from "@/components/ui/button";

export default function AdminError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <h1 className="text-title">This page didn’t load</h1>
      <p className="mt-4 max-w-prose">Something went wrong. Please try again in a moment.</p>
      <Button onClick={() => retry()} className="mt-8">
        Try again
      </Button>
    </>
  );
}
