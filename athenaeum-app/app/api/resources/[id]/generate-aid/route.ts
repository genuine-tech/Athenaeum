import { GeminiOperationError } from '@/lib/ai/gemini-errors';
import { uploadSubjectId } from '@/lib/upload-subject';
import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { readUploadBytes } from '@/lib/ai/upload-content';
import { readOfficeText } from '@/lib/ai/office-text';
import { readAid, validGeneratedAid } from '@/lib/study-aid';
import { generateStudyAid } from '@/lib/ai/gemini';

// F-09: AI Study Aid Generation
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!uploadSubjectId(id)) return NextResponse.json({ error: 'Invalid resource.' }, { status: 400 });
  const supabase = createServiceClient();

  try {
    const body = await request.json().catch(() => null);
    const aid_type = body?.aid_type;
    if (aid_type !== 'summary' && aid_type !== 'quiz' && aid_type !== 'flashcards') {
      return NextResponse.json({ error: 'Choose a study guide, quiz or flashcards.' }, { status: 400 });
    }

    const { data: resource, error: resError } = await supabase
      .from('resources')
      .select('file_url, file_type, ai_summary')
      .eq('id', id)
      .eq('status', 'ready')
      .maybeSingle();
    if (resError) throw resError;
    if (!resource) {
      return NextResponse.json({ error: 'Study tools require a published resource.' }, { status: 404 });
    }

    const { data: cached, error: cacheError } = await supabase
      .from('generated_aids')
      .select('*')
      .eq('resource_id', id)
      .eq('aid_type', aid_type)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (cacheError) throw cacheError;
    if (cached && readAid(aid_type, cached.content)) {
      return NextResponse.json({ aid: cached, cached: true });
    }

    // Get resource chunks for content
    const { data: chunks, error: chunkError } = await supabase
      .from('resource_chunks')
      .select('content')
      .eq('resource_id', id)
      .order('chunk_index', { ascending: true });

    if (chunkError) throw chunkError;
    let content = (chunks ?? []).map(chunk => chunk.content?.trim()).filter(Boolean).join('\n\n');
    let filePart: { data: string; mimeType: string } | undefined;

    if (!content && resource.file_url) {
      try {
        const bytes = await readUploadBytes(resource.file_url, process.env.NEXT_PUBLIC_SUPABASE_URL!);
        const mimeType = resource.file_type;
        if (['application/pdf', 'image/png', 'image/jpeg', 'image/webp'].includes(mimeType)) {
          filePart = { data: bytes.toString('base64'), mimeType };
        } else {
          content = readOfficeText(bytes, mimeType);
        }
      } catch {
        if (!resource.ai_summary?.trim()) {
          return NextResponse.json({ error: 'The original document could not be read.' }, { status: 503 });
        }
      }
    }

    if (!content && !filePart) content = resource.ai_summary?.trim() ?? '';
    if (!content && !filePart) {
      return NextResponse.json({ error: 'There is too little material to study.' }, { status: 422 });
    }

    // Generate study aid with Gemini
    const aidContent = await generateStudyAid(aid_type, content, filePart, request.signal);
    request.signal.throwIfAborted();

    if (!validGeneratedAid(aid_type, aidContent)) {
      return NextResponse.json({ error: 'The study material was incomplete. Try again.' }, { status: 502 });
    }

    // Cache the result
    const { data: saved, error: saveError } = await supabase
      .from('generated_aids')
      .insert({
        resource_id: id,
        aid_type,
        content: aidContent,
      })
      .select()
      .single();

    if (saveError) {
      console.error('Save aid error:', saveError);
      return NextResponse.json({ aid: { content: aidContent }, cached: false });
    }

    return NextResponse.json({ aid: saved, cached: false });
  } catch (error) {
    if (request.signal.aborted) return new NextResponse(null, { status: 499 });
    if (error instanceof GeminiOperationError) {
      const invalid = error.failure === 'invalid response';
      return NextResponse.json({
        error: invalid ? 'The study material was incomplete. Try again.' : 'Study generation is temporarily unavailable.',
      }, { status: invalid ? 502 : 503 });
    }
    console.error('Study aid storage unavailable.');
    return NextResponse.json({ error: 'Generation failed. Please try again.' }, { status: 500 });
  }
}
