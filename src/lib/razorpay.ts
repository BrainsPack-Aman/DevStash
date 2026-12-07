import { createHmac, timingSafeEqual } from "node:crypto";

import Razorpay from "razorpay";

/** The only server code that reads the Razorpay keys or imports the SDK. */

export const MISCONFIGURED = "payment provider misconfigured";

const TIMEOUT_MS = 10_000;
const MAX_RETRIES = 2;

export class PaymentError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** The keys, or a PaymentError after logging which variable is missing (never a value). */
function getKeys(): { keyId: string; keySecret: string } {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    const missing = [!keyId && "RAZORPAY_KEY_ID", !keySecret && "RAZORPAY_KEY_SECRET"].filter(Boolean);
    console.error(`Razorpay is not configured. Missing: ${missing.join(", ")}`);
    throw new PaymentError(MISCONFIGURED, 500);
  }
  return { keyId, keySecret };
}

function withTimeout<T>(promise: PromiseLike<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Razorpay request timed out")), TIMEOUT_MS);
    promise.then(resolve, reject).then(() => clearTimeout(timer));
  });
}

/**
 * Runs one API call. Timeouts, network failures and 5xx answers are retried with backoff; a 4xx
 * never is. Every failure comes out as a PaymentError with the status the route should answer.
 */
async function call<T>(action: string, request: (client: Razorpay) => PromiseLike<T>): Promise<T> {
  const { keyId, keySecret } = getKeys();
  const client = new Razorpay({ key_id: keyId, key_secret: keySecret });

  for (let attempt = 0; ; attempt++) {
    try {
      return await withTimeout(request(client));
    } catch (error) {
      // The SDK rejects with { statusCode, error: { code, description } }; no status means the
      // request never got an answer. Only these fields are logged, never the request itself.
      const failure = error as { statusCode?: number; error?: { code?: string; description?: string } };
      const status = Number(failure?.statusCode) || 0;
      console.error(
        `Razorpay ${action} failed:`,
        status || "no response",
        failure?.error?.code ?? "",
        failure?.error?.description ?? "",
      );

      if (status === 401) throw new PaymentError(MISCONFIGURED, 500);
      if (status >= 400 && status < 500) {
        throw new PaymentError(failure.error?.description ?? "The payment request was refused.", 400);
      }
      if (attempt >= MAX_RETRIES) {
        throw new PaymentError("The payment provider is not responding. Please try again.", 503);
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
    }
  }
}

export async function createRazorpayOrder(input: {
  amount: number;
  currency: string;
  receipt: string;
}): Promise<{ id: string; keyId: string }> {
  const { keyId } = getKeys();
  const order = await call("order creation", (client) =>
    client.orders.create({ ...input, notes: { order_id: input.receipt } }),
  );
  if (!order?.id) {
    console.error("Razorpay order creation answered without an order id.");
    throw new PaymentError("The payment provider sent an unexpected answer.", 502);
  }
  return { id: order.id, keyId };
}

export async function fetchRazorpayPayments(orderId: string) {
  const result = await call("payment lookup", (client) => client.orders.fetchPayments(orderId));
  return result.items.map((payment) => ({
    id: payment.id,
    status: payment.status,
    amount: payment.amount,
    currency: payment.currency,
    method: payment.method,
    error_description: payment.error_description ?? null,
  }));
}

/** Whether Razorpay signed this order and payment pair with our secret (constant-time compare). */
export function isValidPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
  const { keySecret } = getKeys();
  const expected = Buffer.from(createHmac("sha256", keySecret).update(`${orderId}|${paymentId}`).digest("hex"));
  const received = Buffer.from(signature);
  return received.length === expected.length && timingSafeEqual(received, expected);
}
