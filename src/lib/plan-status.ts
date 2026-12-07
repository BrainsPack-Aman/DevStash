/** One line saying where the user's plan stands, for Settings and the upgrade page. */
export function planStatusText(billing: { isPermanent: boolean; proExpiresAt: Date | null }): string {
  if (billing.isPermanent) return "Your account has Pro.";
  if (!billing.proExpiresAt) return "You are on the free plan.";
  const until = billing.proExpiresAt.toLocaleDateString("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" });
  return `You have Pro until ${until}.`;
}
