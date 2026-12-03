import { Suspense } from "react";

import AppShell from "@/components/dashboard/AppShell";

// One shell (top bar and sidebar) for the dashboard, the item lists and the
// profile. Because they share this layout, it stays mounted while the user
// moves between them and only the main area changes.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={null}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
