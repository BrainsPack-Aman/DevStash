import { redirect } from "next/navigation";
import { connection } from "next/server";

import { auth } from "@/auth";
import UpgradeToPro from "@/components/billing/UpgradeToPro";
import { SESSION_ENDED_PATH } from "@/lib/auth-routes";
import { getBillingStatus } from "@/lib/db/payments";
import { planStatusText } from "@/lib/plan-status";

export const metadata = { title: "Upgrade · DevStash" };

export default async function UpgradePage() {
  await connection();
  const userId = (await auth())?.user?.id;
  if (!userId) {
    redirect(SESSION_ENDED_PATH);
  }
  const billing = await getBillingStatus(userId);
  if (!billing) {
    redirect(SESSION_ENDED_PATH);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header className="animate-in fade-in slide-in-from-bottom-1 duration-500 motion-reduce:animate-none">
        <h1 className="heading text-2xl">Upgrade to Pro</h1>
        <p className="text-muted-foreground">{planStatusText(billing)}</p>
      </header>

      <UpgradeToPro
        name={billing.name}
        email={billing.email}
        isPro={billing.isPro}
        isPermanent={billing.isPermanent}
        currentPlan={billing.currentPlan}
      />

      <p className="text-sm text-muted-foreground">
        One-time payment through Razorpay. It does not renew by itself.
      </p>
    </div>
  );
}
