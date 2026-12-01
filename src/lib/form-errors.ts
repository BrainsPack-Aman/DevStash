import type { ZodError } from "zod";

import type { FieldErrors } from "@/types/auth";

/** The first message for each field of a failed Zod parse. */
export function getFieldErrors(error: ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "");
    errors[field] ??= issue.message;
  }
  return errors;
}
