import { Suspense } from "react";

import AppShell from "@/components/dashboard/AppShell";

export default function ProfileLayout({ children }: LayoutProps<"/profile">) {
  return (
    <Suspense fallback={null}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
