import type { Metadata } from "next";

import Logo from "@/components/dashboard/Logo";
import ThemeSelector from "@/components/dashboard/ThemeSelector";
import ThemeToggle from "@/components/dashboard/ThemeToggle";
import NotFoundContent from "@/components/not-found/NotFoundContent";

export const metadata: Metadata = {
  title: "Page not found | DevStash",
};

// Shown for every URL that matches no route. Inside the signed-in app, `(app)/not-found.tsx` is used instead.
export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col bg-primary/10">
      <header className="flex h-16 items-center justify-between gap-2 px-4 md:px-6">
        <Logo />
        <div className="flex items-center gap-1 md:gap-2">
          <ThemeSelector />
          <ThemeToggle />
        </div>
      </header>
      <NotFoundContent />
    </div>
  );
}
