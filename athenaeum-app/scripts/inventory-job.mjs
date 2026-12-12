import { configuration } from "./inventory-config.mjs";

export function jobOptions(env, args) {
  const [mode] = args;
  if (args.length !== 1 || !["audit", "preview", "apply"].includes(mode))
    throw new Error("invalid_mode");
  if (mode === "audit") {
    const database = env.NEXT_PUBLIC_SUPABASE_URL, key = env.SUPABASE_SERVICE_ROLE_KEY;
    if (!database || !key) throw new Error("missing_database");
    return { mode, database, key };
  }
  const flags = mode === "apply" ? ["--apply"] : [];
  const options = configuration(env, flags);
  if (options.apply && !options.checkpointPath) throw new Error("checkpoint_required");
  return { mode, ...options };
}
