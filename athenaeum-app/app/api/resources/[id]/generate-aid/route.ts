import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { generateStudyAid } from '@/lib/ai/gemini';

// F-09: AI Study Aid Generation
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = createServiceClient();

  try {
    const body = await request.json().catch(() => null);
    const aid_type = body?.aid_type;
    if (aid_type !== 'summary' && aid_type !== 'quiz' && aid_type !== 'flashcards') {
      return NextResponse.json({ error: 'Choose a study guide, quiz or flashcards.' }, { status: 400 });
    }

    const { data: resource, error: resError } = await supabase
      .from('resources')
      .select('title, file_url, file_type, ai_summary, ai_tags')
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
    if (cached) return NextResponse.json({ aid: cached });

    // Get resource chunks for content
    const { data: chunks } = await supabase
      .from('resource_chunks')
      .select('content')
      .eq('resource_id', id)
      .order('chunk_index', { ascending: true });

    let content = (chunks || []).map(c => c.content).filter(Boolean).join('\n\n');
    let filePart: { data: string; mimeType: string } | undefined;

    // If chunks are not present, fetch the file directly (supports PDFs and images)
    if (!content && resource.file_url) {
      try {
        const fileRes = await fetch(resource.file_url);
        if (fileRes.ok) {
          const buffer = await fileRes.arrayBuffer();
          if (resource.file_type === 'application/pdf' && buffer.byteLength < 15 * 1024 * 1024) {
            filePart = {
              data: Buffer.from(buffer).toString('base64'),
              mimeType: 'application/pdf',
            };
            content = `Academic Course Material: ${resource.title}. Please extract and analyze all pages and key technical concepts.`;
          } else if (resource.file_type?.startsWith('image/') && buffer.byteLength < 15 * 1024 * 1024) {
            filePart = {
              data: Buffer.from(buffer).toString('base64'),
              mimeType: resource.file_type,
            };
            content = `Academic Diagram / Scanned Note: ${resource.title}.`;
          } else {
            content = new TextDecoder().decode(buffer).slice(0, 15000);
          }
        }
      } catch (fileErr) {
        console.warn('Could not download raw file for aid generation:', fileErr);
      }
    }

    // Fallback: If still no content, use metadata
    if (!content && !filePart) {
      content = [
        `Title: ${resource.title}`,
        resource.ai_summary ? `Summary: ${resource.ai_summary}` : '',
        resource.ai_tags?.length ? `Topic Tags: ${resource.ai_tags.join(', ')}` : '',
      ].filter(Boolean).join('\n\n');
    }

    if (!content && !filePart) {
      return NextResponse.json({ error: 'No content available for this resource' }, { status: 400 });
    }

    // Generate study aid with Gemini
    const aidContent = await generateStudyAid(aid_type, content, filePart);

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
      return NextResponse.json({ aid: { content: aidContent } });
    }

    return NextResponse.json({ aid: saved });
  } catch (error) {
    console.error('Study aid error:', error);
    return NextResponse.json({ error: 'Generation failed. Please try again.' }, { status: 500 });
  }
}
