import { randomBytes } from "node:crypto";

import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { createPaymentOrder, getBillingStatus } from "@/lib/db/payments";
import { canBuyPlan, isProPlan, PRO_CURRENCY, PRO_PLANS } from "@/lib/plans";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import { createRazorpayOrder, PaymentError } from "@/lib/razorpay";

function fail(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

/** Creates a Razorpay order for DevStash Pro. The browser names a plan; the server sets the price. */
export async function POST(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId) return fail("Your session has expired. Sign in again.", 401);

  const limit = await checkRateLimit("payment", getClientIp(request.headers), userId);
  if (!limit.success) return rateLimitResponse(limit.reset);

  const body = (await request.json().catch(() => null)) as { plan?: unknown } | null;
  const plan = body?.plan;
  if (!isProPlan(plan)) return fail("plan must be \"monthly\" or \"yearly\".", 400);

  try {
    const status = await getBillingStatus(userId);
    if (!status) return fail("Your session has expired. Sign in again.", 401);
    if (status.isPermanent) return fail("Your account already has Pro.", 400);
    if (!canBuyPlan(status.currentPlan, plan)) {
      return fail("You can buy this plan once your current one ends.", 400);
    }

    const { amount } = PRO_PLANS[plan];
    // Our reference for the order (27 characters; Razorpay allows 40).
    const receipt = `ds_${randomBytes(12).toString("hex")}`;
    const order = await createRazorpayOrder({ amount, currency: PRO_CURRENCY, receipt });
    await createPaymentOrder({
      id: receipt,
      userId,
      plan,
      amount,
      currency: PRO_CURRENCY,
      razorpayOrderId: order.id,
    });

    return NextResponse.json({
      success: true,
      order_id: order.id,
      amount,
      currency: PRO_CURRENCY,
      key_id: order.keyId,
      receipt,
    });
  } catch (error) {
    if (error instanceof PaymentError) return fail(error.message, error.status);
    console.error("Creating a payment order failed:", error);
    return fail("Something went wrong", 500);
  }
}
