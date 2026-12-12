import { isAbsolute } from "node:path";

export function configuration(env, args) {
  const { LIBRARY_SYNC_FILE: file, LIBRARY_SYNC_URL: url, LIBRARY_SYNC_TOKEN: token,
    LIBRARY_SYNC_ADMIN: actor, NEXT_PUBLIC_SUPABASE_URL: database, SUPABASE_SERVICE_ROLE_KEY: key } = env;
  if (args.some(arg => !["--apply", "--watch", "--initialize"].includes(arg))) throw new Error("invalid_arguments");
  if (!database || !key) throw new Error("missing_database");
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(actor)) throw new Error("invalid_admin");
  if (!!file === !!url || (file && token)) throw new Error("choose_one_source");
  if (token && token === key) throw new Error("invalid_feed_token");
  const seconds = Number(env.LIBRARY_SYNC_SECONDS ?? "900");
  const maxAdd = Number(env.LIBRARY_SYNC_MAX_ADD ?? "20");
  if (!Number.isSafeInteger(seconds) || seconds < 60 || seconds > 86400) throw new Error("invalid_interval");
  if (!Number.isSafeInteger(maxAdd) || maxAdd < 1 || maxAdd > 200) throw new Error("invalid_limit");
  const checkpointPath = env.LIBRARY_SYNC_CHECKPOINT;
  const initialize = args.includes("--initialize");
  if (checkpointPath !== undefined &&
      (!isAbsolute(checkpointPath) || !/\.inventory\.json$/i.test(checkpointPath)))
    throw new Error("invalid_checkpoint");
  if (initialize && (!checkpointPath || !args.includes("--apply") || args.includes("--watch")))
    throw new Error("invalid_initialization");
  return { checkpointPath, initialize, actor, database, key, url, token, file, seconds, maxAdd,
    apply: args.includes("--apply"), watch: args.includes("--watch") };
}
