import { NextRequest, NextResponse } from 'next/server';
import { processResource } from './process-resource';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const key = request.headers.get('x-service-key');
  if (!key || key !== process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return processResource((await params).id);
}
