import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { embedText } from '@/lib/ai/gemini';
import { readSemanticSearch } from '@/lib/vault-search';
import { keywordMatches } from './keyword-matches';

// F-05: Semantic Search
// POST — Embed query → pgvector similarity search → ranked results
export async function POST(request: NextRequest) {
  return search(await request.json().catch(() => null), request.signal);
}

async function search(body: unknown, signal: AbortSignal) {
  if (signal.aborted) return new NextResponse(null, { status: 499 });
  const input = readSemanticSearch(body);
  if ('error' in input) return NextResponse.json({ error: input.error }, { status: 400 });
  const supabase = createServiceClient();

  try {
    const { query, subject_id, resource_type } = input;

    let results;

    try {
      // Semantic search via embeddings
      const queryEmbedding = await embedText(query, signal);

      const { data, error } = await supabase.rpc('match_resource_chunks', {
        query_embedding: queryEmbedding,
        match_threshold: 0.3,
        match_count: 20,
        filter_subject_id: subject_id || null,
      }).abortSignal(signal);

      if (error) throw error;

      // Group chunks by resource and get full resource data
      const resourceIds = [...new Set((data || []).map((d: { resource_id: string }) => d.resource_id))];
      
      if (resourceIds.length > 0) {
        let matches = supabase
          .from('resources')
          .select(`
            *,
            subjects(id, name, code),
            profiles!uploader_id(id, full_name, role)
          `)
          .in('id', resourceIds)
          .eq('status', 'ready');

        if (resource_type) matches = matches.eq('resource_type', resource_type);
        const { data: resources, error: resourceError } = await matches.abortSignal(signal);
        if (resourceError) throw resourceError;

        // Merge similarity scores
        results = (resources || []).map(resource => {
          const matchingChunks = (data || []).filter(
            (d: { resource_id: string }) => d.resource_id === resource.id
          );
          const maxSimilarity = Math.max(
            ...matchingChunks.map((c: { similarity: number }) => c.similarity)
          );
          return { ...resource, similarity: maxSimilarity };
        }).sort((a: { similarity: number }, b: { similarity: number }) => b.similarity - a.similarity);
      } else {
        results = [];
      }

    } catch {
      if (signal.aborted) return new NextResponse(null, { status: 499 });
      console.warn('Vault semantic search unavailable. Attempting keyword search.');
      results = await keywordMatches(supabase, input, signal);
      
      return NextResponse.json({ 
        results,
        fallback: true,
        message: 'AI semantic search unavailable — showing keyword matches',
      });
    }

    return NextResponse.json({ results, fallback: false });

  } catch {
    if (signal.aborted) return new NextResponse(null, { status: 499 });
    console.error('Vault search failed.');
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  return search({
    query: searchParams.get('q') || searchParams.get('query'),
    subject_id: searchParams.get('subject_id'),
    resource_type: searchParams.get('resource_type'),
  }, request.signal);
}

