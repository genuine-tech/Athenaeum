import { createClient as createSupabaseClient } from '@supabase/supabase-js';

// Server-side Supabase client with service-role key
// Use this ONLY in API route handlers — never expose to the client
export function createServiceClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}

// Server-side Supabase client using anon key (for user-scoped RLS operations)
export function createServerClient(request: Request) {
  const authorization = request.headers.get('authorization');
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: authorization ? { Authorization: authorization } : {} },
    }
  );
}

export async function requestUser(request: Request, db: ReturnType<typeof createServiceClient>) {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  return error ? null : data.user;
}
