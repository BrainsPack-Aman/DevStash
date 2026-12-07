import { redirect } from "next/navigation";
import { connection } from "next/server";

import { auth } from "@/auth";
import DashboardSection from "@/components/dashboard/DashboardSection";
import ProfileInfo from "@/components/profile/ProfileInfo";
import ProfileStats from "@/components/profile/ProfileStats";
import { SESSION_ENDED_PATH } from "@/lib/auth-routes";
import { getBillingStatus } from "@/lib/db/payments";
import { getProfile } from "@/lib/db/profile";

export const metadata = { title: "Profile · DevStash" };

export default async function ProfilePage() {
  await connection();
  // The proxy already turns signed-out visitors away; this also gives the user id.
  const userId = (await auth())?.user?.id;
  if (!userId) {
    redirect(SESSION_ENDED_PATH);
  }
  // The account may have been deleted while the session cookie lives on.
  const [profile, billing] = await Promise.all([getProfile(userId), getBillingStatus(userId)]);
  if (!profile) {
    redirect(SESSION_ENDED_PATH);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <header className="animate-in fade-in slide-in-from-bottom-1 duration-500 motion-reduce:animate-none">
        <h1 className="heading text-2xl">Profile</h1>
        <p className="text-muted-foreground">Your account and what you have stashed.</p>
      </header>

      <ProfileInfo profile={profile} isPro={billing?.isPro ?? false} />

      <DashboardSection title="Usage" description="Items and collections in your account.">
        <ProfileStats profile={profile} />
      </DashboardSection>
    </div>
  );
}
