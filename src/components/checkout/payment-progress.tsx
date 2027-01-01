"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const secondsBetweenChecks = 2;
const maxChecks = 15;

/** Stripe confirms payments to the server a moment after the customer returns, so look again shortly. */
export function PaymentProgress({ checkoutId }: { checkoutId: string }) {
  const router = useRouter();
  const [checks, setChecks] = useState(0);
  const isSlow = checks >= maxChecks;

  useEffect(() => {
    if (isSlow) return;
    const timer = setTimeout(async () => {
      // A lost connection counts as "not yet".
      const reply = await fetch(`/checkout/status?checkout=${checkoutId}`).catch(() => null);
      const status: unknown = reply?.ok ? await reply.json() : "OPEN";
      if (status !== "OPEN") router.refresh();
      setChecks(checks + 1);
    }, secondsBetweenChecks * 1000);
    return () => clearTimeout(timer);
  }, [checks, checkoutId, isSlow, router]);

  return (
    <p role="status" className="text-lg">
      {isSlow
        ? "This is taking longer than usual. If you paid, your order is on its way to us and you don’t need to pay again. Please check this page again in a few minutes."
        : "We’re waiting for Stripe to confirm your payment. This usually takes a few seconds."}
    </p>
  );
}
