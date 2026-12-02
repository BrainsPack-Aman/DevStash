import Link from "next/link";

import TipCard from "@/components/auth/TipCard";
import Logo from "@/components/dashboard/Logo";
import ThemeSelector from "@/components/dashboard/ThemeSelector";
import ThemeToggle from "@/components/dashboard/ThemeToggle";

// Shared by the sign-in, register and verify-email pages.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-page flex flex-1 flex-col bg-primary/10">
      <header className="flex h-(--auth-header) items-center justify-between gap-2 px-4 md:px-6">
        <Link href="/" aria-label="DevStash home">
          <Logo />
        </Link>
        <div className="flex items-center gap-1 md:gap-2">
          <ThemeSelector />
          <ThemeToggle />
        </div>
      </header>
      {/* The form and the tip sit together, just above the middle: the space
          below them is a little larger than the space above. So the page never
          needs scrolling, the shortest screens drop the tip, and shorter ones
          drop it while a form-wide message is showing. */}
      <main className="group/auth flex flex-1 flex-col items-center px-4 py-4 short:py-2">
        <div className="flex-[2_1_0px]" />
        <div className="flex w-full flex-col items-center gap-(--auth-split)">
          <div className="flex w-full justify-center">{children}</div>
          <TipCard className="w-full max-w-md short:group-has-[[role=alert]]/auth:hidden shortest:hidden" />
        </div>
        <div className="flex-[3_1_0px]" />
      </main>
    </div>
  );
}
