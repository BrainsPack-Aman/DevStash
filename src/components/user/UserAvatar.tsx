import Image from "next/image";
import { cn } from "cn";

import { getInitials } from "@/lib/initials";
import type { SessionUser } from "@/types/auth";

interface UserAvatarProps {
  user: SessionUser;
  className?: string;
  // The picture's rendered width, so the browser loads a sharp enough file.
  sizes?: string;
}

// The user's picture when there is one, otherwise their initials. It is
// decorative: the link or button around it carries the label.
export default function UserAvatar({ user, className, sizes = "36px" }: UserAvatarProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-semibold text-foreground",
        className,
      )}
    >
      {user.image ? (
        <Image src={user.image} alt="" fill sizes={sizes} className="object-cover" />
      ) : (
        getInitials(user.name, user.email)
      )}
    </span>
  );
}
