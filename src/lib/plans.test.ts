import { describe, expect, it } from "vitest";

import { canBuyPlan } from "@/lib/plans";

describe("canBuyPlan", () => {
  it("allows either plan when none is running", () => {
    expect(canBuyPlan(null, "monthly")).toBe(true);
    expect(canBuyPlan(null, "yearly")).toBe(true);
  });

  it("lets a monthly user move up to yearly only", () => {
    expect(canBuyPlan("monthly", "monthly")).toBe(false);
    expect(canBuyPlan("monthly", "yearly")).toBe(true);
  });

  it("allows nothing during a yearly plan", () => {
    expect(canBuyPlan("yearly", "monthly")).toBe(false);
    expect(canBuyPlan("yearly", "yearly")).toBe(false);
  });
});
