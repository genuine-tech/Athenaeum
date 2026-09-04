import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';

// Server-side profile creation & auto-confirmation
// Bypasses client RLS and auto-confirms email if email confirmation was left enabled
export async function POST(request: NextRequest) {
  const supabase = createServiceClient();

  try {
    const { id, full_name, role } = await request.json();

    if (!id) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    // 1. Auto-confirm email so user is never blocked by unconfirmed email
    try {
      await supabase.auth.admin.updateUserById(id, { email_confirm: true });
    } catch (adminErr) {
      console.warn('Auto-confirm warning:', adminErr);
    }

    const updateData: any = { id };
    if (full_name !== undefined) updateData.full_name = full_name;
    if (role !== undefined) updateData.role = role;

    // 2. Upsert profile using service role (immune to client-side RLS restrictions)
    const { data, error } = await supabase
      .from('profiles')
      .upsert(updateData)
      .select()
      .single();

    if (error) {
      console.error('Profile upsert error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ profile: data });
  } catch (err: any) {
    console.error('Sync profile error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
