import { hasStaffAccess } from '@/lib/campus-access';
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
    if (!hasStaffAccess(user)) {
      return NextResponse.json({ error: 'Only faculty and admin can create subjects' }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const department = typeof body?.department === 'string' ? body.department.trim() : '';
    const semester = body?.semester;
    const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() || null : null;
    if (!name || name.length > 120 || !department || department.length > 100 ||
        !Number.isInteger(semester) || semester < 1 || semester > 8 ||
        (body.code != null && typeof body.code !== 'string') || (code && code.length > 24)) {
      return NextResponse.json({ error: 'Check the course details and semester.' }, { status: 400 });
    }

    // Check for duplicate code
    if (code) {
      const { data: existing, error: lookupError } = await supabase
        .from('subjects')
        .select('id')
        .ilike('code', code.replace(/[\\%_]/g, '\\$&'))
        .limit(1)
        .maybeSingle();
      if (lookupError) throw lookupError;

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
