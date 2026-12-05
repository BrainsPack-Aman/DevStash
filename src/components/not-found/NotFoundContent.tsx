import Link from "next/link";
import { cn } from "cn";

import CursorEyes from "@/components/not-found/CursorEyes";
import { buttonVariants } from "@/components/ui/button";

/** The 404 message and the way home, shared by the standalone page and the one inside the app shell. */
export default function NotFoundContent() {
  return (
    // Tighter on short screens, such as a phone held sideways.
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-8 text-center [@media(max-height:30rem)]:gap-3 [@media(max-height:30rem)]:py-2">
      <CursorEyes />
      <h1 className="heading text-4xl md:text-6xl [@media(max-height:30rem)]:text-3xl">404, Page Not Found.</h1>
      <Link href="/dashboard" className={cn(buttonVariants({ size: "lg" }), "h-11 px-6 text-base")}>
        Please Take Me Home
      </Link>
    </main>
  );
}
