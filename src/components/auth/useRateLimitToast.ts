"use client";

import { useEffect } from "react";
import { toast } from "sonner";

interface RateLimitedResult {
  error?: string;
  rateLimited?: boolean;
}

// One toast id, so repeated refusals replace the toast instead of stacking.
export const RATE_LIMIT_TOAST_ID = "rate-limit";

/** Shows a toast each time a form's result says the attempt was rate limited. */
export function useRateLimitToast(result: RateLimitedResult | null | undefined) {
  useEffect(() => {
    if (result?.rateLimited && result.error) {
      toast.error(result.error, { id: RATE_LIMIT_TOAST_ID });
    }
  }, [result]);
}
