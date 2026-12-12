import { serveDocument } from "@/lib/supabase/serve-document";

export function GET(request: Request) {
  return serveDocument(request, "fee-statement");
}
