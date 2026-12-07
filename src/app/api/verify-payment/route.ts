import { after, NextResponse } from "next/server";

import { auth } from "@/auth";
import { findPaymentOrder, markOrderPaid } from "@/lib/db/payments";
import { sendProWelcomeEmail } from "@/lib/payment-email";
import { isValidPaymentSignature, PaymentError } from "@/lib/razorpay";

function fail(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

/**
 * Checks Razorpay's signature and only then gives the user Pro. Safe to repeat: the signature is
 * checked every time, and an order that is already paid is not applied again.
 */
export async function POST(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId) return fail("Your session has expired. Sign in again.", 401);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const orderId = body?.razorpay_order_id;
  const paymentId = body?.razorpay_payment_id;
  const signature = body?.razorpay_signature;
  if (typeof orderId !== "string" || !orderId) return fail("razorpay_order_id is required.", 400);
  if (typeof paymentId !== "string" || !paymentId) return fail("razorpay_payment_id is required.", 400);
  if (typeof signature !== "string" || !signature) return fail("razorpay_signature is required.", 400);

  try {
    if (!isValidPaymentSignature(orderId, paymentId, signature)) {
      return fail("The payment could not be verified.", 400);
    }

    const order = await findPaymentOrder(userId, orderId);
    if (!order) return fail("Order not found.", 404);
    if (!order.paidAt) {
      // Non-null only for the request that applied the payment, so a retry sends no second email.
      const applied = await markOrderPaid(userId, orderId, paymentId);
      if (applied) after(() => sendProWelcomeEmail(applied));
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof PaymentError) return fail(error.message, error.status);
    console.error("Verifying a payment failed:", error);
    return fail("Something went wrong", 500);
  }
}
