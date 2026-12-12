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
    const decision = body.decision;
    const userId = user.id;
    const reason = body.reason;

    if (!decision || !['approve', 'reject', 'archive'].includes(decision)) {
      return NextResponse.json({ error: 'Decision must be approve, reject, or archive' }, { status: 400 });
    }

    // Verify user role (faculty/admin)
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();

    if (!profile || !['faculty', 'admin'].includes(profile.role)) {
      // Check if archiving own resource
      if (decision === 'archive') {
        const { data: resource } = await supabase
          .from('resources')
          .select('uploader_id')
          .eq('id', id)
          .single();
        
        if (!resource || resource.uploader_id !== userId) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      } else {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }

    let newStatus: string;
    switch (decision) {
      case 'approve':
        newStatus = 'ready';
        break;
      case 'reject':
        newStatus = 'flagged';
        break;
      case 'archive':
        newStatus = 'archived';
        break;
      default:
        newStatus = 'ready';
    }

    const updateData: Record<string, unknown> = {
      status: newStatus,
      approved_by: userId,
      approved_at: new Date().toISOString(),
    };

    if (reason) {
      // Store archive reason in ai_summary field (reuse, no schema change needed)
      updateData.ai_summary = `[Archived: ${reason}] ${(await supabase.from('resources').select('ai_summary').eq('id', id).single()).data?.ai_summary || ''}`;
    }

    const { error } = await supabase
      .from('resources')
      .update(updateData)
      .eq('id', id);

    if (error) {
      console.error('Approve error:', error);
      return NextResponse.json({ error: 'Failed to update resource' }, { status: 500 });
    }

    return NextResponse.json({ status: newStatus, message: `Resource ${decision}d successfully` });
  } catch (error) {
    console.error('Approve error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
