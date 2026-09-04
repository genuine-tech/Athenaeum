import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';

// F-08: Upvote/Downvote
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = createServiceClient();

  try {
    const { vote, user_id } = await request.json();

    if (!vote || !['up', 'down'].includes(vote)) {
      return NextResponse.json({ error: 'Invalid vote. Must be "up" or "down"' }, { status: 400 });
    }

    // Upsert vote (unique per user+resource)
    const { error: voteError } = await supabase
      .from('resource_feedback')
      .upsert(
        { resource_id: id, user_id, vote },
        { onConflict: 'resource_id,user_id' }
      );

    if (voteError) {
      console.error('Vote error:', voteError);
      return NextResponse.json({ error: 'Failed to record vote' }, { status: 500 });
    }

    // Recompute counts
    const { count: upCount } = await supabase
      .from('resource_feedback')
      .select('*', { count: 'exact', head: true })
      .eq('resource_id', id)
      .eq('vote', 'up');

    const { count: downCount } = await supabase
      .from('resource_feedback')
      .select('*', { count: 'exact', head: true })
      .eq('resource_id', id)
      .eq('vote', 'down');

    await supabase
      .from('resources')
      .update({ upvotes: upCount || 0, downvotes: downCount || 0 })
      .eq('id', id);

    return NextResponse.json({ upvotes: upCount || 0, downvotes: downCount || 0 });
  } catch (error) {
    console.error('Vote error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
