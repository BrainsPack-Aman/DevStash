import { Suspense } from "react";

import AppShell from "@/components/dashboard/AppShell";

export default function ItemsLayout({ children }: LayoutProps<"/items">) {
  return (
    <Suspense fallback={null}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
