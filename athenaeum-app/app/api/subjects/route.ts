import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient, requestUser } from '@/lib/supabase/server';

// F-15: Subject/Taxonomy Creation
// GET — list all subjects
export async function GET() {
  const supabase = createServiceClient();

  try {
    const { data, error } = await supabase
      .from('subjects')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch subjects' }, { status: 500 });
    }

    return NextResponse.json({ subjects: data || [] });
  } catch (error) {
    console.error('Subjects error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST — Create a new subject (faculty/admin only)
export async function POST(request: NextRequest) {
  const supabase = createServiceClient();

  try {
    const user = await requestUser(request, supabase);
    if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
    const { name, code, department, semester } = await request.json().catch(() => ({}));

    if (typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Subject name is required' }, { status: 400 });
    }

    // Verify faculty/admin role
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!profile || !['faculty', 'admin'].includes(profile.role)) {
      return NextResponse.json({ error: 'Only faculty and admin can create subjects' }, { status: 403 });
    }

    // Check for duplicate code
    if (code) {
      const { data: existing } = await supabase
        .from('subjects')
        .select('id')
        .eq('code', code)
        .limit(1)
        .single();

      if (existing) {
        return NextResponse.json({ error: 'A subject with this code already exists' }, { status: 409 });
      }
    }

    const { data, error } = await supabase
      .from('subjects')
      .insert({ name, code, department, semester, created_by: user.id })
      .select()
      .single();

    if (error) {
      console.error('Subject creation error:', error);
      return NextResponse.json({ error: 'Failed to create subject' }, { status: 500 });
    }

    return NextResponse.json({ subject: data }, { status: 201 });
  } catch (error) {
    console.error('Subject error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
