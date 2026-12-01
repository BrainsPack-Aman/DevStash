import type { RegisterInput, RegisterResponse } from "@/types/auth";

const REQUEST_FAILED = "Could not create the account. Please try again.";

/** Sends a registration to the API. Network and server failures never throw. */
export async function registerAccount(input: RegisterInput): Promise<RegisterResponse> {
  try {
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return (await response.json()) as RegisterResponse;
  } catch {
    return { success: false, error: REQUEST_FAILED };
  }
}
