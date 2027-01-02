import { readCartOwner } from "@/server/cart/cart-owner";
import { getCheckoutResult } from "@/server/orders/orders";

/** A light check for the waiting page. Answers only the visitor who started the payment. */
export async function GET(request: Request) {
  const owner = await readCartOwner();
  const id = new URL(request.url).searchParams.get("checkout") ?? "";
  const result = owner && (await getCheckoutResult(owner, id));
  return Response.json(result?.status ?? null);
}
