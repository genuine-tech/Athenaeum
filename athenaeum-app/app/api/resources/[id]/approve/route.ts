import { hasStaffAccess } from '@/lib/campus-access';
import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient, requestUser } from '@/lib/supabase/server';

// F-14: Faculty Moderation & Archive
// POST — approve/reject/archive a resource
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = createServiceClient();

  try {
    const user = await requestUser(request, supabase);
    if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    const decision = body?.decision;
    const userId = user.id;

    if (!decision || !['approve', 'reject', 'archive'].includes(decision)) {
      return NextResponse.json({ error: 'Decision must be approve, reject, or archive' }, { status: 400 });
    }

    const staff = hasStaffAccess(user);
    if (!staff && decision !== 'archive') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const newStatus = decision === 'approve' ? 'ready' : decision === 'reject' ? 'flagged' : 'archived';
    // Check the state and ownership in the write itself so only one reviewer wins.
    let update = supabase.from('resources')
      .update({
        status: newStatus,
        ...(decision === 'approve' ? { approved_by: userId, approved_at: new Date().toISOString() } : {}),
      })
      .eq('id', id)
      .in('status', decision === 'archive' ? ['ready'] : ['pending_approval', 'needs_review']);
    if (!staff) update = update.eq('uploader_id', userId);
    const { data, error } = await update.select('id,subject_id,supersedes_resource_id').maybeSingle();

    if (error) {
      console.error('Approve error:', error);
      return NextResponse.json({ error: 'Failed to update resource' }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: 'This action is no longer available. Refresh the resource.' }, { status: 409 });
    }
    if (decision === 'approve' && data.supersedes_resource_id && data.subject_id) {
      const { error: versionError } = await supabase.from('resources')
        .update({ freshness_score: 0.3 })
        .eq('id', data.supersedes_resource_id)
        .eq('subject_id', data.subject_id)
        .eq('status', 'ready');
      if (versionError) console.error('Previous edition freshness update failed', versionError.code);
    }
    return NextResponse.json({ status: newStatus });
  } catch (error) {
    console.error('Approve error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
