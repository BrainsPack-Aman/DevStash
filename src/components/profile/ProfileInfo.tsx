import { CalendarDays, Mail } from "lucide-react";

import ProBadge from "@/components/user/ProBadge";
import UserAvatar from "@/components/user/UserAvatar";
import { DASHBOARD_CARD_CLASS } from "@/lib/card-styles";
import { formatLongDate } from "@/lib/format";
import type { ProfileData } from "@/types/profile";

export default function ProfileInfo({ profile, isPro }: { profile: ProfileData; isPro: boolean }) {
  const { name, email, image, createdAt } = profile;

  return (
    <div className={`${DASHBOARD_CARD_CLASS} flex flex-col items-center gap-4 sm:flex-row sm:gap-6`}>
      <UserAvatar
        user={{ name, email, image }}
        sizes="96px"
        className="size-24 text-3xl"
      />
      <div className="min-w-0 space-y-2 text-center sm:text-left">
        <div className="flex items-center justify-center gap-2 sm:justify-start">
          <h2 className="heading truncate text-xl">{name ?? email}</h2>
          {isPro && <ProBadge />}
        </div>
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground sm:justify-start">
          <Mail className="size-4 shrink-0" />
          <span className="truncate">{email}</span>
        </p>
        <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground sm:justify-start">
          <CalendarDays className="size-4 shrink-0" />
          Member since {formatLongDate(createdAt)}
        </p>
      </div>
    </div>
  );
}
