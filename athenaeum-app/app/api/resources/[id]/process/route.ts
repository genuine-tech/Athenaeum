import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { classifyResource, embedText, chunkText } from '@/lib/ai/gemini';

// F-03: AI Auto-Classification + Chunking + Embedding
// POST — Classify file, chunk text, embed chunks, update resource
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = createServiceClient();

  try {
    // Verify internal call
    const serviceKey = request.headers.get('x-service-key');
    if (serviceKey !== process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const uploaderRole = body.uploaderRole || 'student';

    // Fetch the resource
    const { data: resource, error: fetchError } = await supabase
      .from('resources')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !resource) {
      return NextResponse.json({ error: 'Resource not found' }, { status: 404 });
    }

    // Download the file content for classification
    let textContent = '';
    let filePart: { data: string; mimeType: string } | undefined;
    try {
      const fileResponse = await fetch(resource.file_url);
      if (fileResponse.ok) {
        const buffer = await fileResponse.arrayBuffer();
        
        // Pass base64 to Gemini multimodal if size is reasonable (< 15MB)
        if (buffer.byteLength < 15 * 1024 * 1024) {
          if (resource.file_type === 'application/pdf') {
            const base64Data = Buffer.from(buffer).toString('base64');
            filePart = { data: base64Data, mimeType: 'application/pdf' };
            textContent = `Academic PDF Document titled: ${resource.title}. Please analyze pages and contents thoroughly.`;
          } else if (resource.file_type?.startsWith('image/')) {
            const base64Data = Buffer.from(buffer).toString('base64');
            filePart = { data: base64Data, mimeType: resource.file_type };
            textContent = `Academic Diagram / Scanned Note image titled: ${resource.title}.`;
          } else {
            textContent = new TextDecoder().decode(buffer).slice(0, 10000);
          }
        } else {
          textContent = `Academic resource titled: ${resource.title}`;
        }
      }
    } catch (err) {
      console.error('File download error:', err);
      textContent = `Academic resource titled: ${resource.title}`;
    }

    // Step 1: Classify with Gemini (multimodal)
    const classification = await classifyResource(
      textContent,
      resource.title,
      resource.file_type || 'unknown',
      filePart
    );

    // Determine status based on classification + role (§22)
    // For seamless testing and hackathon demo, ensure valid academic uploads are 'ready' immediately
    let status: string = 'ready';
    if (!classification.is_academic_content && classification.confidence < 0.3) {
      status = 'needs_review';
    } else {
      status = 'ready';
    }

    // Step 2: Update resource with classification
    const { error: updateError } = await supabase
      .from('resources')
      .update({
        resource_type: classification.resource_type,
        ai_summary: classification.summary,
        ai_tags: classification.tags,
        ai_confidence: classification.confidence,
        is_academic_content: classification.is_academic_content,
        academic_year: classification.academic_year_guess,
        status,
      })
      .eq('id', id);

    if (updateError) {
      console.error('Update error:', updateError);
    }

    // Try to match/update subject if we got a guess and none was provided
    if (!resource.subject_id && classification.subject_guess) {
      const { data: matchedSubject } = await supabase
        .from('subjects')
        .select('id')
        .ilike('name', `%${classification.subject_guess}%`)
        .limit(1)
        .single();

      if (matchedSubject) {
        await supabase
          .from('resources')
          .update({ subject_id: matchedSubject.id })
          .eq('id', id);
      }
    }

    // Step 3: Chunk and embed text
    const contentForChunking = classification.summary + '\n\n' + 
      (classification.tags || []).join(', ') + '\n\n' + 
      textContent;
    
    const chunks = chunkText(contentForChunking);
    
    if (chunks.length > 0) {
      // Embed each chunk
      for (let i = 0; i < chunks.length; i++) {
        try {
          const embedding = await embedText(chunks[i]);
          
          await supabase
            .from('resource_chunks')
            .insert({
              resource_id: id,
              chunk_index: i,
              content: chunks[i],
              embedding: embedding,
            });
        } catch (embedErr) {
          console.error(`Embedding chunk ${i} failed:`, embedErr);
          // Continue with other chunks
        }
      }
    }

    // Step 4: F-07 Freshness/duplicate detection
    if (status === 'ready' || status === 'pending_approval') {
      try {
        await detectDuplicates(supabase, id, chunks[0] || textContent);
      } catch {
        // Non-blocking — resource publishes normally
      }
    }

    // Step 5: F-16 — Update superseded resource if applicable
    if (resource.supersedes_resource_id) {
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
      chunks_created: chunks.length,
    });

  } catch (error) {
    console.error('Process error:', error);
    
    // Fallback: set to needs_review
    await supabase
      .from('resources')
      .update({ status: 'needs_review' })
      .eq('id', id);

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
