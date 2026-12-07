"use client";

import { startTransition } from "react";
import Link from "next/link";
import { ChevronUp, LogOut, Settings, Sparkles, UserRound } from "lucide-react";

import { signOutUser } from "@/actions/auth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import ProBadge from "@/components/user/ProBadge";
import UserAvatar from "@/components/user/UserAvatar";
import { PROFILE_PATH, SETTINGS_PATH, UPGRADE_PATH } from "@/lib/auth-routes";
import type { SessionUser } from "@/types/auth";

const FOCUS_RING = "outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

interface SidebarUserProps {
  user: SessionUser;
  collapsed: boolean;
  onNavigate?: () => void;
}

function SettingsItem({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <DropdownMenuItem render={<Link href={SETTINGS_PATH} onClick={onNavigate} />}>
      <Settings />
      Settings
    </DropdownMenuItem>
  );
}

function UpgradeItem({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <DropdownMenuItem render={<Link href={UPGRADE_PATH} onClick={onNavigate} />}>
      <Sparkles />
      Upgrade plan
    </DropdownMenuItem>
  );
}

function SignOutItem() {
  return (
    <DropdownMenuItem onClick={() => startTransition(() => signOutUser())}>
      <LogOut />
      Sign out
    </DropdownMenuItem>
  );
}

// The narrow sidebar has room for the avatar only, so it opens the whole menu.
function CollapsedUser({ user }: { user: SessionUser }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Account menu"
        title={user.name ?? user.email}
        className={`relative rounded-full ${FOCUS_RING}`}
      >
        <UserAvatar user={user} />
        {user.isPro && <ProBadge className="absolute -bottom-1.5 left-1/2 h-4 -translate-x-1/2 px-1 text-[0.6rem]" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-44">
        <DropdownMenuItem render={<Link href={PROFILE_PATH} />}>
          <UserRound />
          Profile
        </DropdownMenuItem>
        <UpgradeItem />
        <SettingsItem />
        <SignOutItem />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// The bottom of the sidebar: the avatar goes to the profile, and the name
// beside it opens the account menu.
export default function SidebarUser({ user, collapsed, onNavigate }: SidebarUserProps) {
  if (collapsed) {
    return <CollapsedUser user={user} />;
  }

  return (
    <>
      <Link
        href={PROFILE_PATH}
        onClick={onNavigate}
        aria-label="Profile"
        title="Profile"
        className={`rounded-full ${FOCUS_RING}`}
      >
        <UserAvatar user={user} />
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger
          className={`flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 text-left transition-colors hover:bg-accent ${FOCUS_RING}`}
        >
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="truncate text-sm font-medium">{user.name ?? user.email}</span>
              {user.isPro && <ProBadge />}
            </span>
            {user.name && (
              <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
            )}
          </span>
          <ChevronUp aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="end">
          <UpgradeItem onNavigate={onNavigate} />
          <SettingsItem onNavigate={onNavigate} />
          <SignOutItem />
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
