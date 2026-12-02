import { describe, expect, it } from "vitest";

import { buildAccountDeletionEmail } from "@/lib/account-deletion-email";

describe("buildAccountDeletionEmail", () => {
  it("puts the code and its lifetime in both versions", () => {
    const email = buildAccountDeletionEmail("a@example.com", "004217");

    expect(email.to).toBe("a@example.com");
    expect(email.text).toContain("004217");
    expect(email.html).toContain("004217");
    expect(email.text).toContain("10 minutes");
    expect(email.html).toContain("10 minutes");
  });
});
