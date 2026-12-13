import { createServiceClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Report one bit of readiness. Never return configuration, records or upstream errors.
export async function GET() {
  let ready = false;
  try {
    if (process.env.GEMINI_API_KEY?.trim() && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()) {
      const { error } = await createServiceClient().from("subjects")
        .select("id").limit(1).abortSignal(AbortSignal.timeout(5000));
      ready = !error;
    }
  } catch {
    // Missing configuration, timeouts and unreachable storage all fail readiness.
  }
  return Response.json({ ready }, {
    status: ready ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
