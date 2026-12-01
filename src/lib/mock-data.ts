// Placeholder user for the dashboard welcome heading. The sidebar shows the real
// signed-in user.

import type { CurrentUser } from "@/types/dashboard";

export const currentUser: CurrentUser = {
  id: "user-1",
  name: "Jamie Davis",
  email: "demo@devstash.io",
  isPro: false,
  workspace: "Studio workspace",
};
