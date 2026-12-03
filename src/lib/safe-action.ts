export const FAILED_MESSAGE = "Something went wrong. Please try again.";
export const TOO_LARGE_MESSAGE = "That is too large to save. Shorten it and try again.";

/** What `safeAction` returns when the action threw instead of answering. */
export interface ActionFailure {
  success: false;
  error: string;
  fieldErrors?: undefined;
}

/** The error Next.js raises when a server action's request is over its 1 MB limit. */
function isBodyTooLarge(error: unknown): boolean {
  return error instanceof Error && /body exceeded|payload too large|\b413\b/i.test(error.message);
}

/**
 * Runs a server action and turns anything it throws (a network failure, a rejected request body,
 * a crash on the server) into the same `{ success: false, error }` the action returns for a
 * normal failure. Without it, an error thrown inside a form's transition reaches React's error
 * boundary and replaces the whole page.
 */
export async function safeAction<T extends { success: boolean }>(
  run: () => Promise<T>,
): Promise<T | ActionFailure> {
  try {
    return await run();
  } catch (error) {
    console.error("Server action failed:", error);
    return { success: false, error: isBodyTooLarge(error) ? TOO_LARGE_MESSAGE : FAILED_MESSAGE };
  }
}
