import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import Stripe from "stripe";

/**
 * A small stand-in for Stripe, so tests run offline and without an account. It keeps payment pages
 * in memory, adds 13% tax in Ontario and 5% elsewhere, and sends signed messages like the real one.
 * These keys open nothing.
 */
export const fakeStripeKey = "sk_test_standin";
export const fakeWebhookSecret = "whsec_standin";

// Form fields such as line_items[0][quantity], kept flat.
type Fields = Record<string, string>;
type Page = {
  id: string;
  status: "open" | "complete" | "expired";
  fields: Fields;
  lineCents: number;
  discountCents: number;
  shippingCents: number;
  taxCents: number;
};

/** A message about a payment page. Give other details for other kinds of message. */
export function signedEvent(
  type: string,
  sessionId: string,
  id = `evt_${randomUUID()}`,
  object: object = { id: sessionId, object: "checkout.session" },
) {
  const body = JSON.stringify({ id, object: "event", type, data: { object } });
  const signature = Stripe.webhooks.generateTestHeaderString({ payload: body, secret: fakeWebhookSecret });
  return { body, signature };
}

type FakeRefund = {
  id: string;
  object: "refund";
  amount: number;
  status: string;
  payment_intent: string;
  reason: null;
  metadata: { reason?: string };
  created: number;
};

export class FakeStripe {
  readonly refunds: FakeRefund[] = [];
  private readonly refundsByKey = new Map<string, FakeRefund>();
  readonly pages = new Map<string, Page>();
  /** Makes the next request fail, like an outage. */
  failNext = false;
  private readonly customers = new Map<string, Fields>();
  private readonly coupons = new Map<string, Fields>();
  private server?: Server;

  constructor(
    private readonly port: number,
    /** Where messages go. Left out when a test delivers them itself. */
    private readonly webhookUrl?: string,
  ) {}

  async start() {
    this.server = createServer((request, response) => {
      this.handle(request, response).catch((error) => send(response, 500, { error: { message: String(error) } }));
    });
    await new Promise<void>((resolve) => this.server?.listen(this.port, "127.0.0.1", resolve));
  }

  async stop() {
    this.server?.closeAllConnections();
    await new Promise((resolve) => this.server?.close(resolve));
  }

  pay(id: string) {
    this.page(id).status = "complete";
  }

  expire(id: string) {
    this.page(id).status = "expired";
  }

  /** As Stripe does when someone refunds a payment on its own site. */
  refund(paymentIntent: string, amount: number, reason = ""): FakeRefund {
    const page = [...this.pages.values()].find(({ id }) => `pi_${id}` === paymentIntent);
    const before = this.refunds
      .filter((refund) => refund.payment_intent === paymentIntent && refund.status !== "failed")
      .reduce((sum, refund) => sum + refund.amount, 0);
    if (!page || before + amount > this.total(page)) throw new Error("Refund is more than the payment.");
    const refund: FakeRefund = {
      id: `re_${randomUUID()}`,
      object: "refund",
      amount,
      status: "succeeded",
      payment_intent: paymentIntent,
      reason: null,
      metadata: { reason },
      created: Math.floor(Date.now() / 1000),
    };
    this.refunds.unshift(refund);
    return refund;
  }

  private page(id: string): Page {
    const page = this.pages.get(id);
    if (!page) throw new Error(`There is no payment page ${id}.`);
    return page;
  }

  private async handle(request: IncomingMessage, response: ServerResponse) {
    const { pathname, searchParams } = new URL(request.url ?? "/", "http://stand-in");
    const fields = Object.fromEntries(new URLSearchParams(await readBody(request)));
    const [, root, id = "", action] = pathname.replace("/v1/checkout/sessions", "/sessions").split("/");

    if (pathname.startsWith("/v1/") && request.headers.authorization !== `Bearer ${fakeStripeKey}`) {
      return send(response, 401, { error: { type: "invalid_request_error", message: "Wrong key." } });
    }
    if (this.failNext) {
      this.failNext = false;
      return send(response, 400, { error: { type: "invalid_request_error", message: "Stand-in failure." } });
    }
    if (pathname === "/v1/customers") return send(response, 200, save(this.customers, "cus", fields));
    if (pathname === "/v1/coupons") return send(response, 200, save(this.coupons, "coupon", fields));
    if (pathname === "/v1/refunds" && request.method === "GET") {
      const data = this.refunds.filter((refund) => refund.payment_intent === searchParams.get("payment_intent"));
      return send(response, 200, { object: "list", data, has_more: false, url: "/v1/refunds" });
    }
    if (pathname === "/v1/refunds") {
      const key = String(request.headers["idempotency-key"]);
      try {
        const made =
          this.refundsByKey.get(key) ??
          this.refund(fields.payment_intent ?? "", Number(fields.amount), fields["metadata[reason]"]);
        this.refundsByKey.set(key, made);
        return send(response, 200, made);
      } catch (error) {
        return send(response, 400, { error: { type: "invalid_request_error", message: String(error) } });
      }
    }
    if (root === "sessions" && !id) return send(response, 200, this.toSession(this.open(fields)));
    if (root === "sessions") {
      const page = this.page(id);
      if (action === "expire") {
        if (page.status !== "open") {
          return send(response, 400, { error: { type: "invalid_request_error", message: "This session is not open." } });
        }
        page.status = "expired";
      }
      return send(response, 200, this.toSession(page));
    }
    if (root === "pay") return this.payPage(request, response, this.page(id));
    send(response, 404, { error: { message: `The stand-in does not know ${pathname}.` } });
  }

  private open(fields: Fields): Page {
    let lineCents = 0;
    for (let i = 0; fields[`line_items[${i}][quantity]`]; i++) {
      lineCents += Number(fields[`line_items[${i}][quantity]`]) * Number(fields[`line_items[${i}][price_data][unit_amount]`]);
    }
    const customer = this.customers.get(fields.customer ?? "");
    const minutes = (Number(fields.expires_at) * 1000 - Date.now()) / 60_000;
    if (!customer || fields["automatic_tax[enabled]"] !== "true" || minutes < 30) throw new Error("Bad payment page.");
    const discountCents = Number(this.coupons.get(fields["discounts[0][coupon]"] ?? "")?.amount_off ?? 0);
    const shippingCents = Number(fields["shipping_options[0][shipping_rate_data][fixed_amount][amount]"]);
    const rate = customer["shipping[address][state]"] === "ON" ? 13 : 5;
    const page: Page = {
      id: `cs_test_${randomUUID().replaceAll("-", "")}`,
      status: "open",
      fields,
      lineCents,
      discountCents,
      shippingCents,
      taxCents: Math.round(((lineCents - discountCents + shippingCents) * rate) / 100),
    };
    this.pages.set(page.id, page);
    return page;
  }

  private total(page: Page) {
    return page.lineCents - page.discountCents + page.shippingCents + page.taxCents;
  }

  private toSession(page: Page) {
    const isPaid = page.status === "complete";
    const isFree = this.total(page) === 0;
    return {
      id: page.id,
      object: "checkout.session",
      status: page.status,
      payment_status: isFree ? "no_payment_required" : isPaid ? "paid" : "unpaid",
      payment_intent: isPaid && !isFree ? `pi_${page.id}` : null,
      url: page.status === "open" ? `http://127.0.0.1:${this.port}/pay/${page.id}` : null,
      currency: "cad",
      amount_subtotal: page.lineCents,
      amount_total: this.total(page),
      automatic_tax: { enabled: true, status: "complete" },
      total_details: {
        amount_discount: page.discountCents,
        amount_shipping: page.shippingCents,
        amount_tax: page.taxCents,
      },
    };
  }

  private async payPage(request: IncomingMessage, response: ServerResponse, page: Page) {
    if (request.method === "POST") {
      page.status = "complete";
      // A moment later and twice, as the real one may do.
      const event = signedEvent("checkout.session.completed", page.id);
      for (const delay of [1500, 1700]) setTimeout(() => this.deliver(event), delay);
      response.writeHead(303, { location: page.fields.success_url }).end();
      return;
    }
    response.writeHead(200, { "content-type": "text/html" }).end(`<!doctype html><title>Stand-in payment page</title>
      <h1>Stand-in payment page</h1><p>Tax: ${page.taxCents}</p><p>Total: ${this.total(page)}</p>
      <form method="post"><button>Pay</button></form><a href="${page.fields.cancel_url}">Cancel</a>`);
  }

  private async deliver({ body, signature }: ReturnType<typeof signedEvent>) {
    if (!this.webhookUrl) return;
    const headers = { "stripe-signature": signature, "content-type": "application/json" };
    const reply = await fetch(this.webhookUrl, { method: "POST", body, headers }).catch((error: unknown) => error);
    if (!(reply instanceof Response) || !reply.ok) console.error("The shop refused a payment message", reply);
  }
}

function save(store: Map<string, Fields>, prefix: string, fields: Fields) {
  const id = `${prefix}_${randomUUID()}`;
  store.set(id, fields);
  return { id, object: prefix };
}

function send(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
}

async function readBody(request: IncomingMessage): Promise<string> {
  let body = "";
  for await (const chunk of request) body += chunk;
  return body;
}
