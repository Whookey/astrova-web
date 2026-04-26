import { redirect } from "next/navigation";
import { getCurrentUserProfileDetails } from "@/lib/queries/profiles";

export async function requireCurrentUserProfile(pathname: string) {
  const profile = await getCurrentUserProfileDetails();
  if (!profile) {
    redirect(`/giris?next=${encodeURIComponent(pathname)}`);
  }
  return profile;
}

export async function redirectAuthenticatedUser() {
  const profile = await getCurrentUserProfileDetails();
  if (profile) {
    redirect(`/u/${profile.username}`);
  }
}
