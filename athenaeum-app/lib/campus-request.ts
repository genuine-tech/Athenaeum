import type { DocumentKind } from "./campus-document";
import { createClient } from "./supabase/client";

// Capture the expected account before starting work. A session change must
// never turn a live request into a sample request or another student's write.
export async function campusRequest(
  path: "/api/library" | "/api/library/inventory" | "/api/library/inventory?view=editions" | "/api/attendance" | "/api/placement" | "/api/erp" | "/api/profile/activity"
    | `/api/erp/records?${string}` | "/api/erp/records"
    | `/api/erp/${DocumentKind}${"" | "?download=1"}`,
  account: string | undefined,
  init: RequestInit = {},
) {
  const headers = new Headers(init.headers);
  if (account) {
    const { data: { session }, error } = await createClient().auth.getSession();
    if (error || !session || session.user.id !== account) {
      throw new Error("The campus session has changed.");
    }
    headers.set("Authorization", "Bearer " + session.access_token);
  }
  return fetch(path, { ...init, headers, cache: "no-store" });
}
