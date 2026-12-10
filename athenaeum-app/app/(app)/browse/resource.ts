export interface Resource {
  id: string;
  title: string;
  resource_type: string;
  file_url?: string | null;
  file_type?: string | null;
  ai_summary: string | null;
  ai_tags: string[] | null;
  freshness_score: number;
  upvotes: number;
  downvotes: number;
  status: string;
  created_at: string;
  subjects: { id: string; name: string; code: string } | null;
  profiles: { id: string; full_name: string; role: string } | null;
}
