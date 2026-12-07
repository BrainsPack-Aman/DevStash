/** DevStash Pro: what it costs and how long a payment lasts. Shared with the browser. */
export const PRO_CURRENCY = "INR";

/** Amounts are in paise. The server always takes the price from here, never from the browser. */
export const PRO_PLANS = {
  monthly: { label: "Monthly", amount: 69_900, days: 30 },
  yearly: { label: "Yearly", amount: 599_900, days: 365 },
} as const;

export type ProPlan = keyof typeof PRO_PLANS;

export function isProPlan(value: unknown): value is ProPlan {
  return typeof value === "string" && Object.hasOwn(PRO_PLANS, value);
}

/** Whether the user has Pro right now. No expiry date means Pro does not run out. */
export function isProActive(
  user: { isPro: boolean; proExpiresAt?: Date | null },
  now = new Date(),
): boolean {
  return user.isPro && (!user.proExpiresAt || user.proExpiresAt > now);
}

/**
 * Whether a plan can be bought while `current` is running: monthly users may move up to yearly,
 * and nothing else can be bought until the running plan ends.
 */
export function canBuyPlan(current: ProPlan | null, plan: ProPlan): boolean {
  return !current || (current === "monthly" && plan === "yearly");
}

/** The new expiry after paying: time still left is kept and the plan is added to it. */
export function extendProExpiry(current: Date | null, plan: ProPlan, now = new Date()): Date {
  const from = current && current > now ? current : now;
  return new Date(from.getTime() + PRO_PLANS[plan].days * 24 * 60 * 60 * 1000);
}
