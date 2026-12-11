import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { readSemanticSearch, type VaultFallback } from '@/lib/vault-search';
import { keywordMatches } from './keyword-matches';
import { vaultMatches } from './vault-matches';
import { getVaultEmbedding } from './query-embedding';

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

    let fallbackReason: VaultFallback = 'no_semantic_matches';

    try {
      // Semantic search via embeddings
      const queryEmbedding = await getVaultEmbedding(query, signal);

      const results = await vaultMatches(supabase, queryEmbedding, subject_id, resource_type, signal);
      if (results.length) return NextResponse.json({ results, fallback: false });
    } catch {
      if (signal.aborted) return new NextResponse(null, { status: 499 });
      console.warn('Vault semantic search unavailable. Attempting keyword search.');
      fallbackReason = 'unavailable';
    }

    const results = await keywordMatches(supabase, input, signal).catch((error) => {
      if (signal.aborted || fallbackReason === 'unavailable') throw error;
      return [];
    });
    if (fallbackReason === 'no_semantic_matches' && !results.length)
      return NextResponse.json({ results, fallback: false });
    return NextResponse.json({
      results,
      fallback: true,
      fallback_reason: fallbackReason,
      message: fallbackReason === 'unavailable'
        ? 'AI semantic search unavailable — showing keyword matches'
        : 'No related concepts matched — showing keyword matches',
    });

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

