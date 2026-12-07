"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { type CheckoutSuccess, loadCheckout } from "@/components/billing/load-checkout";
import { Button } from "@/components/ui/button";
import { FREE_AI_CREDITS } from "@/lib/ai-credits";
import { resetAiExhausted } from "@/lib/ai-session";
import { DASHBOARD_CARD_CLASS } from "@/lib/card-styles";
import { canBuyPlan, PRO_PLANS, type ProPlan } from "@/lib/plans";

const BRAND_COLOR = "#191a23";

const FREE_FEATURES = [
  "Snippets, prompts, commands, notes and links",
  "Files and images",
  "Collections, favorites and search",
  `AI fill for ${FREE_AI_CREDITS} items`,
];
const PRO_FEATURES = ["Everything in Free", "Unlimited AI fill", "Pro badge on your account"];

const YEARLY_SAVING = Math.round((1 - PRO_PLANS.yearly.amount / (PRO_PLANS.monthly.amount * 12)) * 100);

function formatRupees(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN")}`;
}

function PlanCard({
  title,
  price,
  period,
  note,
  features,
  children,
}: {
  title: string;
  price: string;
  period: string;
  note?: string;
  features: string[];
  children: React.ReactNode;
}) {
  return (
    <div className={`${DASHBOARD_CARD_CLASS} flex flex-col gap-4`}>
      <div className="space-y-1">
        <h2 className="heading text-lg">{title}</h2>
        <p>
          <span className="text-3xl font-semibold">{price}</span>{" "}
          <span className="text-sm text-muted-foreground">{period}</span>
        </p>
        <p className="min-h-5 text-sm text-muted-foreground">{note}</p>
      </div>
      <ul className="flex-1 space-y-2 text-sm">
        {features.map((feature) => (
          <li key={feature} className="flex gap-2">
            <Check aria-hidden className="mt-0.5 size-4 shrink-0" />
            {feature}
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}

interface UpgradeToProProps {
  name: string;
  email: string;
  isPro: boolean;
  /** Pro with no end date, so there is nothing to buy. */
  isPermanent: boolean;
  /** The plan running now; it limits what can be bought until it ends. */
  currentPlan: ProPlan | null;
}

/** The plan cards with their checkout buttons. */
export default function UpgradeToPro({ name, email, isPro, isPermanent, currentPlan }: UpgradeToProProps) {
  const router = useRouter();
  const [busy, setBusy] = useState<ProPlan | null>(null);

  async function verify(payment: CheckoutSuccess) {
    try {
      const response = await fetch("/api/verify-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payment),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error);
      resetAiExhausted();
      toast.success("Payment received. You now have DevStash Pro.");
      router.refresh();
    } catch {
      toast.error(
        `We could not confirm your payment. If money was taken, contact support with payment ID ${payment.razorpay_payment_id}.`,
      );
    } finally {
      setBusy(null);
    }
  }

  async function pay(plan: ProPlan) {
    setBusy(plan);
    try {
      await loadCheckout();
      const response = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const order = await response.json();
      if (!response.ok || !order.success || !window.Razorpay) {
        toast.error(order.error ?? "Checkout could not start. Please try again.");
        setBusy(null);
        return;
      }

      const checkout = new window.Razorpay({
        key: order.key_id,
        order_id: order.order_id,
        amount: order.amount,
        currency: order.currency,
        name: "DevStash",
        description: `DevStash Pro (${PRO_PLANS[plan].label.toLowerCase()})`,
        prefill: { name, email },
        notes: { order_id: order.receipt },
        theme: { color: BRAND_COLOR },
        handler: (payment) => void verify(payment),
        // Closing the window is a cancellation, not an error.
        modal: { ondismiss: () => setBusy(null) },
      });
      // The window stays open for another try on the same order.
      checkout.on("payment.failed", ({ error }) => {
        toast.error(error.description ?? "The payment failed. You can try again.");
      });
      checkout.open();
    } catch {
      toast.error("Checkout could not start. Check your connection and try again.");
      setBusy(null);
    }
  }

  function planButton(plan: ProPlan) {
    const available = !isPermanent && canBuyPlan(currentPlan, plan);
    let label = `Get ${PRO_PLANS[plan].label.toLowerCase()}`;
    if (busy === plan) label = "Opening checkout…";
    else if (plan === currentPlan) label = "Current plan";
    else if (!available) label = "Not available";
    else if (currentPlan) label = "Upgrade to yearly";

    return (
      <Button
        variant={plan === "yearly" && available ? "default" : "outline"}
        disabled={busy !== null || !available}
        onClick={() => pay(plan)}
      >
        {label}
      </Button>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <PlanCard title="Free" price="₹0" period="forever" features={FREE_FEATURES}>
        <Button variant="outline" disabled>
          {isPro ? "Included" : "Current plan"}
        </Button>
      </PlanCard>
      <PlanCard
        title="Pro monthly"
        price={formatRupees(PRO_PLANS.monthly.amount)}
        period={`for ${PRO_PLANS.monthly.days} days`}
        features={PRO_FEATURES}
      >
        {planButton("monthly")}
      </PlanCard>
      <PlanCard
        title="Pro yearly"
        price={formatRupees(PRO_PLANS.yearly.amount)}
        period={`for ${PRO_PLANS.yearly.days} days`}
        note={`Save ${YEARLY_SAVING}% compared with paying monthly`}
        features={PRO_FEATURES}
      >
        {planButton("yearly")}
      </PlanCard>
    </div>
  );
}
