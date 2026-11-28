"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";

import Logo from "@/components/dashboard/Logo";
import ThemeSelector from "@/components/dashboard/ThemeSelector";
import ThemeToggle from "@/components/dashboard/ThemeToggle";
import { buttonVariants } from "@/components/ui/button";
import { NAV_LINKS } from "@/lib/home-content";

function subscribeToScroll(callback: () => void) {
  window.addEventListener("scroll", callback, { passive: true });
  return () => window.removeEventListener("scroll", callback);
}

const getIsScrolled = () => window.scrollY > 8;
const getServerIsScrolled = () => false;

// Stays on top, and turns solid once the page scrolls.
export default function HomeHeader() {
  const scrolled = useSyncExternalStore(subscribeToScroll, getIsScrolled, getServerIsScrolled);

  return (
    <header
      data-scrolled={scrolled}
      className="sticky top-0 z-40 border-b border-transparent transition-colors data-[scrolled=true]:border-border data-[scrolled=true]:bg-background/90 data-[scrolled=true]:backdrop-blur"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 md:px-6">
        <Logo />
        <nav aria-label="Sections" className="hidden items-center gap-6 text-sm font-medium md:flex">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="underline-offset-4 hover:underline">
              {link.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-1 md:gap-2">
          <ThemeSelector />
          <ThemeToggle />
          <Link href="/dashboard" className={buttonVariants({ size: "lg" })}>
            Open my stash
          </Link>
        </div>
      </div>
    </header>
  );
}
