import Link from "next/link";

import Logo from "@/components/dashboard/Logo";
import Reveal from "@/components/home/Reveal";
import { NAV_LINKS } from "@/lib/home-content";

const COLUMNS = [
  { title: "Explore", links: NAV_LINKS },
  { title: "App", links: [{ href: "/dashboard", label: "Dashboard" }] },
];

function FooterLinks() {
  return (
    <nav aria-label="Footer" className="flex gap-16 md:gap-24">
      {COLUMNS.map((column) => (
        <div key={column.title} className="space-y-3">
          <h2 className="text-sm text-muted-foreground">{column.title}</h2>
          <ul className="space-y-3 font-medium">
            {column.links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="underline-offset-4 hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

// The app name across the whole page. It is drawn as SVG text stretched to a set
// length, so it fits exactly in every theme's heading font.
function Wordmark() {
  return (
    <svg viewBox="0 0 1000 184" aria-hidden className="block w-full">
      <text
        x="4"
        y="178"
        textLength="992"
        lengthAdjust="spacingAndGlyphs"
        className="fill-highlight-foreground stroke-highlight-foreground font-heading text-[230px] font-extrabold"
        strokeWidth="5"
        strokeLinejoin="round"
      >
        DevStash
      </text>
    </svg>
  );
}

// The links, then a fade into the theme's accent color with the wordmark on it.
// The fade has its own strip, so no text sits on a changing background.
export default function HomeFooter() {
  return (
    <footer className="border-t border-edge bg-card">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 pt-14 pb-4 md:flex-row md:justify-between md:px-6">
        <div className="space-y-3">
          <Logo />
          <p className="text-sm text-muted-foreground">Your developer knowledge, in one place.</p>
        </div>
        <FooterLinks />
      </div>
      <div aria-hidden className="h-24 bg-linear-to-b from-card to-highlight md:h-40" />
      <div className="bg-highlight px-4 pb-5 md:px-10 md:pb-10">
        <Reveal>
          <Wordmark />
        </Reveal>
      </div>
    </footer>
  );
}
