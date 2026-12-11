import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { classifyResource, embedText } from '@/lib/ai/gemini';
import { chunkText } from '@/lib/ai/chunk-text';
import { readUploadBytes } from '@/lib/ai/upload-content';
import { readOfficeText } from '@/lib/ai/office-text';

// F-03: AI Auto-Classification + Chunking + Embedding
export async function processResource(id: string) {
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
    if (resource.status !== 'processing') {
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

    const status = classification.is_academic_content && classification.confidence >= 0.6
      ? 'ready'
      : 'needs_review';

    let subjectId = resource.subject_id;
    if (!subjectId) {
      const { data: matchedSubject } = await supabase
        .from('subjects')
        .select('id')
        .ilike('name', `%${classification.subject_guess}%`)
        .limit(1)
        .single();

      subjectId = matchedSubject?.id ?? null;
    }

    // Step 3: Chunk and embed text
    const contentForChunking = [
      textContent || classification.search_excerpt,
      classification.summary,
      classification.tags.join(', '),
    ].filter(Boolean).join('\n\n');

    const chunks = chunkText(contentForChunking);
    if (chunks.length === 0) chunks.push(classification.summary);

    const indexedChunks = [];
    if (status === 'ready') {
      for (const [index, content] of chunks.entries()) {
        indexedChunks.push({
          resource_id: id,
          chunk_index: index,
          content,
          embedding: await embedText(content),
        });
      }
      const { error: indexingError } = await supabase.from('resource_chunks').insert(indexedChunks);
      if (indexingError) throw new Error('The upload embeddings could not be saved.');
    }

    const { data: published, error: updateError } = await supabase
      .from('resources')
      .update({
        resource_type: classification.resource_type,
        ai_summary: classification.summary,
        ai_tags: classification.tags,
        ai_confidence: classification.confidence,
        is_academic_content: classification.is_academic_content,
        academic_year: classification.academic_year_guess,
        subject_id: subjectId,
        status,
      })
      .eq('id', id)
      .eq('status', 'processing')
      .select('id')
      .maybeSingle();
    if (updateError) throw new Error('The upload classification could not be saved.');
    if (!published) return NextResponse.json({ skipped: true });

    // Step 4: F-07 Freshness/duplicate detection
    if (status === 'ready') {
      try {
        await detectDuplicates(supabase, id, chunks[0] || textContent);
      } catch {
        // Non-blocking — resource publishes normally
      }
    }

    // Step 5: F-16 — Update superseded resource if applicable
    if (status === 'ready' && resource.supersedes_resource_id) {
      await supabase
        .from('resources')
        .update({
          freshness_score: 0.3,
        })
        .eq('id', resource.supersedes_resource_id);
    }

    return NextResponse.json({
      classification,
      status,
      chunks_created: indexedChunks.length,
    });

  } catch (error) {
    console.error('Process error:', error);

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

// F-07: Freshness/duplicate detection helper
async function detectDuplicates(
  supabase: ReturnType<typeof createServiceClient>,
  resourceId: string,
  sampleText: string
) {
  try {
    const embedding = await embedText(sampleText);

    // Search for similar resources
    const { data: similar } = await supabase.rpc('match_resource_chunks', {
      query_embedding: embedding,
      match_threshold: 0.85, // High threshold for duplicate detection
      match_count: 5,
    });

    if (similar && similar.length > 0) {
      // Filter out chunks from the same resource
      const otherResources = similar.filter(
        (s: { resource_id: string }) => s.resource_id !== resourceId
      );

      if (otherResources.length > 0) {
        // High similarity — potential duplicate
        const topMatch = otherResources[0];
        if (topMatch.similarity > 0.9) {
          await supabase
            .from('resources')
            .update({
              duplicate_of: topMatch.resource_id,
              freshness_score: 0.5,
            })
            .eq('id', resourceId);
        }
      }
    }
  } catch (err) {
    console.error('Duplicate detection error:', err);
    // Non-blocking
  }
}
