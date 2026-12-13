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
