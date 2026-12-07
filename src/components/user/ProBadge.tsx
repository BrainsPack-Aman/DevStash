import { Badge } from "@/components/ui/badge";
import { cn } from "cn";

/** Marks a user whose Pro is active. */
export default function ProBadge({ className }: { className?: string }) {
  return <Badge className={cn("shrink-0 font-semibold tracking-wide uppercase", className)}>Pro</Badge>;
}
