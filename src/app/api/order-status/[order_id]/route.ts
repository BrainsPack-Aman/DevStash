import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { findPaymentOrder } from "@/lib/db/payments";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { fetchRazorpayPayments, PaymentError } from "@/lib/razorpay";

function fail(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

/**
 * Razorpay's view of the user's own order, for when the browser closed before the payment was
 * verified. Read only: it never marks an order paid.
 */
export async function GET(request: Request, { params }: { params: Promise<{ order_id: string }> }) {
  const userId = (await auth())?.user?.id;
  if (!userId) return fail("Unauthorized", 401);

  const limit = await checkRateLimit("payment", getClientIp(request.headers), userId);
  if (!limit.success) return rateLimitResponse(limit.reset);

  const { order_id: orderId } = await params;

  try {
    const order = await findPaymentOrder(userId, orderId);
    if (!order) return fail("Order not found.", 404);
    const payments = await fetchRazorpayPayments(orderId);
    return NextResponse.json({ success: true, data: { paid: order.paidAt !== null, payments } });
  } catch (error) {
    if (error instanceof PaymentError) return fail(error.message, error.status);
    console.error("Looking up a payment order failed:", error);
    return fail("Something went wrong", 500);
  }
}
