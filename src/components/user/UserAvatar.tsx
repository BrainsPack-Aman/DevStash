import Image from "next/image";
import { cn } from "cn";

import { getInitials } from "@/lib/initials";
import type { SessionUser } from "@/types/auth";

interface UserAvatarProps {
  user: SessionUser;
  className?: string;
}

// The user's picture when there is one, otherwise their initials. It is
// decorative: the link or button around it carries the label.
export default function UserAvatar({ user, className }: UserAvatarProps) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-semibold text-foreground",
        className,
      )}
    >
      {user.image ? (
        <Image src={user.image} alt="" fill sizes="36px" className="object-cover" />
      ) : (
        getInitials(user.name, user.email)
      )}
    </span>
  );
}
