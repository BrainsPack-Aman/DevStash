import { describe, expect, it } from "vitest";

import { getInitials } from "@/lib/initials";

describe("getInitials", () => {
  it("takes the first letters of the first and last names", () => {
    expect(getInitials("Brad Traversy")).toBe("BT");
    expect(getInitials("  ada   king lovelace ")).toBe("AL");
  });

  it("takes one letter from a single name", () => {
    expect(getInitials("brad")).toBe("B");
  });

  it("falls back to the email when there is no name", () => {
    expect(getInitials(null, "demo@devstash.io")).toBe("D");
    expect(getInitials("   ", "demo@devstash.io")).toBe("D");
  });

  it("keeps characters outside the basic plane whole", () => {
    expect(getInitials("🚀 Rocket")).toBe("🚀R");
  });

  it("shows a question mark when there is nothing to use", () => {
    expect(getInitials(undefined)).toBe("?");
  });
});
