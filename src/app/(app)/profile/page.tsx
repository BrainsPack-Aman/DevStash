import { redirect } from "next/navigation";
import { connection } from "next/server";

import { auth } from "@/auth";
import DashboardSection from "@/components/dashboard/DashboardSection";
import ChangePasswordForm from "@/components/profile/ChangePasswordForm";
import DeleteAccountDialog from "@/components/profile/DeleteAccountDialog";
import ProfileInfo from "@/components/profile/ProfileInfo";
import ProfileStats from "@/components/profile/ProfileStats";
import SetPasswordForm from "@/components/profile/SetPasswordForm";
import { SESSION_ENDED_PATH } from "@/lib/auth-routes";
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
  const profile = await getProfile(userId);
  if (!profile) {
    redirect(SESSION_ENDED_PATH);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-10">
      <header className="animate-in fade-in slide-in-from-bottom-1 duration-500 motion-reduce:animate-none">
        <h1 className="heading text-2xl">Profile</h1>
        <p className="text-muted-foreground">Your account and what you have stashed.</p>
      </header>

      <ProfileInfo profile={profile} />

      <DashboardSection title="Usage" description="Items and collections in your account.">
        <ProfileStats profile={profile} />
      </DashboardSection>

      <DashboardSection title="Account" description="Manage your password and your account.">
        <div className="space-y-6">
          {profile.hasPassword ? (
            <div className="space-y-3">
              <h3 className="text-sm font-medium">Change password</h3>
              <p className="text-sm text-muted-foreground">Update the password you use to sign in.</p>
              <ChangePasswordForm email={profile.email} />
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="text-sm font-medium">Set password</h3>
              <p className="text-sm text-muted-foreground">
                You signed in with GitHub, so this account has no password yet. Set one to also sign in
                with your email.
              </p>
              <SetPasswordForm />
            </div>
          )}
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Delete account</h3>
            <p className="text-sm text-muted-foreground">
              Permanently remove your account and everything in it.
            </p>
            <DeleteAccountDialog
              firstName={(profile.name ?? "").trim().split(/\s+/)[0] || "friend"}
              email={profile.email}
            />
          </div>
        </div>
      </DashboardSection>
    </div>
  );
}
