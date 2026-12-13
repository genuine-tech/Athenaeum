import { createClient } from "@supabase/supabase-js";
import { recoveryStorage } from "./recovery-storage";

export const resetPath = "/auth/reset";

function makeRecoveryClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  return createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: {
      flowType: "pkce",
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "athenaeum-reset-" + new URL(url).hostname,
      storage: recoveryStorage(window.localStorage),
    },
  }).auth;
}

let recovery: ReturnType<typeof makeRecoveryClient> | undefined;
function recoveryAuth() {
  return recovery ??= makeRecoveryClient();
}

export function requestReset(email: string) {
  return recoveryAuth().resetPasswordForEmail(email.trim(), {
    redirectTo: new URL(resetPath, window.location.origin).href,
  });
}

// Keep the callback code out of browser history while the exchange is in flight.
// A normal application session is never accepted as proof of a reset request.
export async function openResetLink() {
  const url = new URL(window.location.href);
  const code = url.searchParams.get("code");
  const flowId = url.searchParams.get("sb_flow_id");
  if (!url.search && !url.hash) return { step: "request" } as const;
  window.history.replaceState(window.history.state, "", resetPath);
  if (!code || url.searchParams.has("error") || url.hash.includes("error=")) {
    return { step: "expired" } as const;
  }
  const { data, error } = await recoveryAuth().exchangeCodeForSession(
    code, flowId === null ? undefined : { flowId },
  );
  if (error || !data.user) return { step: "expired" } as const;
  return { step: "change", account: data.user.id } as const;
}

export async function savePassword(account: string, password: string) {
  const auth = recoveryAuth();
  const { data, error } = await auth.getUser();
  if (error || !data.user || data.user.id !== account) return "expired";
  const result = await auth.updateUser({ password });
  if (result.error) {
    if (result.error.code === "same_password") return "same";
    if (result.error.code === "weak_password") return "weak";
    if (result.error.status === 401 || result.error.status === 403) return "expired";
    return "failed";
  }
  // A sign-out network failure must not invite a second password change.
  recovery = undefined;
  await auth.signOut({ scope: "local" }).catch(() => undefined);
  return "saved";
}
