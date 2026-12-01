import { describe, expect, it } from "vitest";

import { registerSchema } from "@/lib/auth-schemas";
import { getFieldErrors } from "@/lib/form-errors";

const valid = {
  name: "Brad Traversy",
  email: "brad@example.com",
  password: "password123",
  confirmPassword: "password123",
};

function errorsFor(input: Partial<typeof valid>) {
  const parsed = registerSchema.safeParse({ ...valid, ...input });
  return parsed.success ? {} : getFieldErrors(parsed.error);
}

describe("getFieldErrors", () => {
  it("returns a message for each invalid field", () => {
    expect(errorsFor({ name: "", email: "nope", password: "short" })).toMatchObject({
      name: "Name is required.",
      email: "Enter a valid email address.",
      password: "Password must be at least 8 characters.",
    });
  });

  it("reports passwords that do not match on the confirmation", () => {
    expect(errorsFor({ confirmPassword: "different123" })).toEqual({
      confirmPassword: "Passwords do not match.",
    });
  });
});
