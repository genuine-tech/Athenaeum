import { NextResponse } from 'next/server';
import { createServiceClient, requestUser } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const db = createServiceClient();
  const user = await requestUser(request, db);
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (!body || (body.id && body.id !== user.id) ||
      !['student', 'faculty'].includes(body.role) ||
      (body.full_name !== undefined && typeof body.full_name !== 'string')) {
    return NextResponse.json({ error: 'Invalid profile details.' }, { status: 400 });
  }

  const { data, error } = await db.from('profiles').upsert({
    id: user.id,
    role: body.role,
    ...(body.full_name?.trim() && { full_name: body.full_name.trim() }),
  }).select().single();
  if (error) return NextResponse.json({ error: 'Could not save profile.' }, { status: 500 });
  return NextResponse.json({ profile: data });
}
