import type { User } from "@supabase/supabase-js";

export function campusRole(user: Pick<User, "app_metadata"> | null) {
  const role: unknown = user?.app_metadata?.campus_role;
  return role === "faculty" || role === "admin" ? role : "student";
}

export function hasStaffAccess(user: Pick<User, "app_metadata"> | null) {
  return campusRole(user) !== "student";
}
