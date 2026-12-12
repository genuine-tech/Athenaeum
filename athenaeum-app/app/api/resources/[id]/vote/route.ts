import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient, requestUser } from '@/lib/supabase/server';

// F-08: Upvote/Downvote
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = createServiceClient();

  try {
    const user = await requestUser(request, supabase);
    if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    const vote = (await request.json().catch(() => null))?.vote;

    if (!vote || !['up', 'down'].includes(vote)) {
      return NextResponse.json({ error: 'Invalid vote. Must be "up" or "down"' }, { status: 400 });
    }

    // Upsert vote (unique per user+resource)
    const { error: voteError } = await supabase
      .from('resource_feedback')
      .upsert(
        { resource_id: id, user_id: user.id, vote },
        { onConflict: 'resource_id,user_id' }
      );

    if (voteError) {
      console.error('Vote error:', voteError);
      return NextResponse.json({ error: 'Failed to record vote' }, { status: 500 });
    }

    // Recompute counts
    const { count: upCount, error: upError } = await supabase
      .from('resource_feedback')
      .select('*', { count: 'exact', head: true })
      .eq('resource_id', id)
      .eq('vote', 'up');

    const { count: downCount, error: downError } = await supabase
      .from('resource_feedback')
      .select('*', { count: 'exact', head: true })
      .eq('resource_id', id)
      .eq('vote', 'down');

    if (upError || downError) throw upError || downError;
    const { error: updateError } = await supabase
      .from('resources')
      .update({ upvotes: upCount || 0, downvotes: downCount || 0 })
      .eq('id', id);

    if (updateError) throw updateError;
    return NextResponse.json({ upvotes: upCount || 0, downvotes: downCount || 0 });
  } catch (error) {
    console.error('Vote error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
