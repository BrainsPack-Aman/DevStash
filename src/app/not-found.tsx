import type { Metadata } from "next";
import Link from "next/link";
import { cn } from "cn";

import Logo from "@/components/dashboard/Logo";
import ThemeSelector from "@/components/dashboard/ThemeSelector";
import ThemeToggle from "@/components/dashboard/ThemeToggle";
import CursorEyes from "@/components/not-found/CursorEyes";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Page not found | DevStash",
};

// Shown for every URL that matches no route.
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

      {/* Tighter on short screens, such as a phone held sideways. */}
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-8 text-center [@media(max-height:30rem)]:gap-3 [@media(max-height:30rem)]:py-2">
        <CursorEyes />
        <h1 className="heading text-4xl md:text-6xl [@media(max-height:30rem)]:text-3xl">
          404, Page Not Found.
        </h1>
        <Link
          href="/dashboard"
          className={cn(buttonVariants({ size: "lg" }), "h-11 px-6 text-base")}
        >
          Please Take Me Home
        </Link>
      </main>
    </div>
  );
}
