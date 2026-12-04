import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { createCollectionSchema } from "@/lib/collection-schemas";
import { createCollection } from "@/lib/db/collections";
import { getFieldErrors } from "@/lib/form-errors";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rate-limit";
import type { CreateCollectionResponse } from "@/types/dashboard";

function fail(body: Extract<CreateCollectionResponse, { success: false }>, status: number) {
  return NextResponse.json<CreateCollectionResponse>(body, { status });
}

/** Creates a collection for the signed-in user; the owner comes from the session, never the body. */
export async function POST(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId) return fail({ success: false, error: "Your session has expired. Sign in again." }, 401);

  const limit = await checkRateLimit("createCollection", getClientIp(request.headers), userId);
  if (!limit.success) return rateLimitResponse(limit.reset);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail({ success: false, error: "Invalid request." }, 400);
  }

  const parsed = createCollectionSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors = getFieldErrors(parsed.error);
    return fail(
      { success: false, error: Object.values(fieldErrors)[0] ?? "Invalid collection.", fieldErrors },
      400,
    );
  }

  try {
    const collection = await createCollection(userId, parsed.data);
    return NextResponse.json<CreateCollectionResponse>({ success: true, data: collection }, { status: 201 });
  } catch (error) {
    console.error("Creating the collection failed:", error);
    return fail({ success: false, error: "Something went wrong. Please try again." }, 500);
  }
}
