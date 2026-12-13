import { matchUploadSubject } from '@/lib/upload-subject';
import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { classifyResource, embedTexts } from '@/lib/ai/gemini';
import { chunkText } from '@/lib/ai/chunk-text';
import { readUploadBytes } from '@/lib/ai/upload-content';
import { readOfficeText } from '@/lib/ai/office-text';

// F-03: AI Auto-Classification + Chunking + Embedding
export async function processResource(id: string, reviewerId: string | null = null) {
  const supabase = createServiceClient();

  try {
    // Fetch the resource
    const { data: resource, error: fetchError } = await supabase
      .from('resources')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !resource) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
    }
    const eligible = reviewerId
      ? ['needs_review', 'pending_approval'].includes(resource.status)
      : resource.status === 'processing';
    if (!eligible && reviewerId) return reviewConflict();
    if (!eligible) {
      return NextResponse.json({ status: resource.status, skipped: true });
    }

    // Download the file content for classification
    const file = await readUploadBytes(resource.file_url, process.env.NEXT_PUBLIC_SUPABASE_URL!);
    const fileType = resource.file_type || 'unknown';
    const useInlineData = ['application/pdf', 'image/png', 'image/jpeg'].includes(fileType);
    const filePart = useInlineData ? { data: file.toString('base64'), mimeType: fileType } : undefined;
    const textContent = useInlineData ? '' : readOfficeText(file, fileType);

    // Step 1: Classify with Gemini (multimodal)
    const classification = await classifyResource(
      textContent,
      resource.title,
      fileType,
      filePart
    );

    const status = reviewerId || (classification.is_academic_content && classification.confidence >= 0.6)
      ? 'ready'
      : 'needs_review';

    let subjectId = resource.subject_id;
    if (!subjectId) {
      const { data: subjects, error } = await supabase.from('subjects').select('id,code,name');
      if (error) throw new Error('Could not resolve the subject.');
      subjectId = matchUploadSubject(classification.subject_guess, subjects ?? []);
    }

    // Step 3: Chunk and embed text
    const contentForChunking = [
      textContent || classification.search_excerpt,
      classification.summary,
      classification.tags.join(', '),
    ].filter(Boolean).join('\n\n');

    const chunks = chunkText(contentForChunking);
    if (chunks.length === 0) chunks.push(classification.summary);

    const metadata = {
      subject_id: subjectId,
      resource_type: classification.resource_type,
      academic_year: classification.academic_year_guess,
      ai_summary: classification.summary,
      ai_tags: classification.tags,
      ai_confidence: classification.confidence,
      is_academic_content: classification.is_academic_content,
    };
    if (status === 'ready') {
      const embeddings = await embedTexts(chunks);
      const { data, error } = await supabase.rpc('publish_vault_resource', {
        target_id: id,
        reviewer_id: reviewerId,
        metadata,
        passages: chunks.map((content, i) => ({ content, embedding: embeddings[i] })),
      });
      if (error) throw new Error('Vault publication failed: ' + error.code);
      if (!data) return reviewerId ? reviewConflict() : NextResponse.json({ skipped: true });
      return NextResponse.json({ classification, status, chunks_created: chunks.length });
    }

    const { data: published, error: updateError } = await supabase
      .from('resources')
      .update({ ...metadata, status })
      .eq('id', id)
      .eq('status', 'processing')
      .select('id')
      .maybeSingle();
    if (updateError) throw new Error('The upload classification could not be saved.');
    if (!published) return NextResponse.json({ skipped: true });

    return NextResponse.json({ classification, status, chunks_created: 0 });
  } catch (error) {
    console.error('Process error:', error);

    if (reviewerId) {
      return NextResponse.json({ error: 'Could not index this file. Refresh the queue before retrying approval.' }, { status: 503 });
    }

    // Fallback: set to needs_review
    const { error: reviewError } = await supabase
      .from('resources')
      .update({ status: 'needs_review' })
      .eq('id', id)
      .eq('status', 'processing');
    if (reviewError) console.error('Could not save the upload review status.');

    return NextResponse.json({ error: 'Processing failed — routed to manual review' }, { status: 500 });
  }
}

function reviewConflict() {
  return NextResponse.json({ error: 'This submission has already changed. Refresh the queue.' }, { status: 409 });
}
