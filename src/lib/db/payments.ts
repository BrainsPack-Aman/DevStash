import type { ProPayment } from "@/lib/payment-email";
import { extendProExpiry, isProActive, isProPlan, type ProPlan } from "@/lib/plans";
import { prisma } from "@/lib/prisma";

/** The user's Pro status and the name and email to prefill the checkout with. */
export async function getBillingStatus(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, email: true, isPro: true, proExpiresAt: true },
  });
  if (!user) return null;
  const active = isProActive(user);
  // The plan running now is the one paid for last. Permanent Pro was not bought.
  const lastPaid =
    active && user.proExpiresAt
      ? await prisma.paymentOrder.findFirst({
          where: { userId, paidAt: { not: null } },
          orderBy: { paidAt: "desc" },
          select: { plan: true },
        })
      : null;
  return {
    name: user.name ?? "",
    email: user.email,
    isPro: active,
    /** Pro with no end date, so there is nothing to buy. */
    isPermanent: active && !user.proExpiresAt,
    proExpiresAt: active ? user.proExpiresAt : null,
    currentPlan: isProPlan(lastPaid?.plan) ? lastPaid.plan : null,
  };
}

export async function createPaymentOrder(data: {
  id: string;
  userId: string;
  plan: ProPlan;
  amount: number;
  currency: string;
  razorpayOrderId: string;
}): Promise<void> {
  await prisma.paymentOrder.create({ data });
}

/** The user's own order, or null (another user's order is never returned). */
export async function findPaymentOrder(userId: string, razorpayOrderId: string) {
  return prisma.paymentOrder.findFirst({
    where: { userId, razorpayOrderId },
    select: { id: true, plan: true, paidAt: true },
  });
}

/**
 * Marks the order paid and gives the user Pro, once: a repeat finds the order already paid and
 * changes nothing. Call only after the payment signature has been verified. Returns what the
 * welcome email needs when this call applied the payment, otherwise null.
 */
export async function markOrderPaid(
  userId: string,
  razorpayOrderId: string,
  razorpayPaymentId: string,
): Promise<ProPayment | null> {
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.paymentOrder.updateMany({
      where: { userId, razorpayOrderId, paidAt: null },
      data: { paidAt: new Date(), razorpayPaymentId },
    });
    if (claimed.count === 0) return null;

    const { plan } = await tx.paymentOrder.findUniqueOrThrow({
      where: { razorpayOrderId },
      select: { plan: true },
    });
    if (!isProPlan(plan)) throw new Error(`Unknown plan on a payment order: ${plan}`);

    // Writing first locks the user's row, so two orders paid at once both add their time.
    const user = await tx.user.update({
      where: { id: userId },
      data: { updatedAt: new Date() },
      select: { email: true, name: true, isPro: true, proExpiresAt: true },
    });
    if (user.isPro && !user.proExpiresAt) return null;

    const proExpiresAt = extendProExpiry(user.proExpiresAt, plan);
    await tx.user.update({ where: { id: userId }, data: { isPro: true, proExpiresAt } });
    return { email: user.email, name: user.name, plan, paymentId: razorpayPaymentId, proExpiresAt };
  });
}
