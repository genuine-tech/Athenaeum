import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';

// F-10: Faculty Analytics Dashboard
export async function GET() {
  const supabase = createServiceClient();

  try {
    // Total resources by status
    const { data: resourcesByStatus } = await supabase
      .from('resources')
      .select('status');

    const statusCounts: Record<string, number> = {};
    (resourcesByStatus || []).forEach((r: { status: string }) => {
      statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
    });

    // Resources per subject
    const { data: resourcesBySubject } = await supabase
      .from('resources')
      .select('subject_id, subjects(name)')
      .eq('status', 'ready');

    const subjectCounts: Record<string, { name: string; count: number }> = {};
    ((resourcesBySubject as any[]) || []).forEach((r: any) => {
      if (r.subject_id) {
        const subjectName = Array.isArray(r.subjects) ? r.subjects[0]?.name : r.subjects?.name;
        if (!subjectCounts[r.subject_id]) {
          subjectCounts[r.subject_id] = { 
            name: subjectName || 'Unknown', 
            count: 0 
          };
        }
        subjectCounts[r.subject_id].count++;
      }
    });

    // Coverage gaps — subjects with fewer than 3 resources
    const { data: allSubjects } = await supabase
      .from('subjects')
      .select('id, name, code, department');

    const coverageGaps = (allSubjects || [])
      .map(subject => ({
        ...subject,
        resource_count: subjectCounts[subject.id]?.count || 0,
      }))
      .filter(s => s.resource_count < 3)
      .sort((a, b) => a.resource_count - b.resource_count);

    // Recent activity (last 7 days)
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    
    const { count: recentUploads } = await supabase
      .from('resources')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', weekAgo.toISOString());

    // Resource types distribution
    const { data: typeDistribution } = await supabase
      .from('resources')
      .select('resource_type')
      .eq('status', 'ready');

    const typeCounts: Record<string, number> = {};
    (typeDistribution || []).forEach((r: { resource_type: string }) => {
      if (r.resource_type) {
        typeCounts[r.resource_type] = (typeCounts[r.resource_type] || 0) + 1;
      }
    });

    // Pending moderation count
    const { count: pendingCount } = await supabase
      .from('resources')
      .select('*', { count: 'exact', head: true })
      .in('status', ['pending_approval', 'needs_review']);

    return NextResponse.json({
      totalResources: (resourcesByStatus || []).length,
      readyResources: statusCounts['ready'] || 0,
      pendingModeration: pendingCount || 0,
      recentUploads: recentUploads || 0,
      subjectCounts: Object.values(subjectCounts),
      coverageGaps,
      typeCounts,
      typeDistribution: typeCounts,
      statusCounts,
    });
  } catch (error) {
    console.error('Analytics error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
