import { NextResponse } from 'next/server';
import { createServiceClient, requestUser } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const db = createServiceClient();
  const user = await requestUser(request, db);
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (body && typeof body === 'object' && 'role' in body)
    return NextResponse.json({ error: 'Campus roles are managed by an administrator.' }, { status: 403 });
  if (!body || (body.id && body.id !== user.id) || typeof body.full_name !== 'string' || !body.full_name.trim() || body.full_name.trim().length > 100)
    return NextResponse.json({ error: 'Provide a name of up to 100 characters for your own profile.' }, { status: 400 });

  const { data, error } = await db.from('profiles')
    .update({ full_name: body.full_name.trim() })
    .eq('id', user.id)
    .select('id,full_name,role,department,semester')
    .single();
  if (error) return NextResponse.json({ error: 'Could not save profile.' }, { status: 500 });
  return NextResponse.json({ profile: data });
}
