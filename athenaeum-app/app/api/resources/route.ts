import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';

// F-04: Browse & Filter — List/filter resources
export async function GET(request: NextRequest) {
  const supabase = createServerClient(request);
  const { searchParams } = new URL(request.url);
  
  const subjectId = searchParams.get('subject_id');
  const resourceType = searchParams.get('resource_type');
  const semester = searchParams.get('semester');
  const status = searchParams.get('status');
  const search = searchParams.get('search');
  const limit = parseInt(searchParams.get('limit') || '50');
  const offset = parseInt(searchParams.get('offset') || '0');

  try {
    let query = supabase
      .from('resources')
      .select(`
        *,
        subjects(id, name, code),
        profiles!uploader_id(id, full_name, role)
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    // Explicit filters can only narrow the rows allowed by the caller's RLS policy.
    if (status !== 'all') query = query.eq('status', status || 'ready');

    if (subjectId) {
      query = query.eq('subject_id', subjectId);
    }
    if (resourceType) {
      query = query.eq('resource_type', resourceType);
    }
    if (semester) {
      query = query.eq('subjects.semester', parseInt(semester));
    }
    if (search) {
      query = query.or(`title.ilike.%${search}%,ai_summary.ilike.%${search}%`);
    }

    const { data, error, count } = await query;

    if (error) {
      console.error('Resources query error:', error);
      return NextResponse.json({ error: 'Failed to fetch resources' }, { status: 500 });
    }

    return NextResponse.json({ resources: data || [], total: count }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Resources error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
