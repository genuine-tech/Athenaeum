import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { embedText, generateAnswer } from '@/lib/ai/gemini';

// F-06: Ask Athenaeum — Grounded RAG Chat
// POST — Embed question → retrieve top-k → grounded generate → cited answer
export async function POST(request: NextRequest) {
  const supabase = createServiceClient();

  try {
    const { session_id, subject_id, message, user_id } = await request.json();

    if (!message) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    const effectiveSubjectId = subject_id && subject_id !== 'all' ? subject_id : null;

    // Get or create session
    let sessionId = session_id;
    if (!sessionId) {
      const { data: newSession, error: sessionError } = await supabase
        .from('chat_sessions')
        .insert({ user_id, subject_id: effectiveSubjectId })
        .select()
        .single();
      
      if (sessionError) {
        console.error('Session creation error:', sessionError);
        return NextResponse.json({ error: 'Failed to create chat session' }, { status: 500 });
      }
      sessionId = newSession.id;
    }

    // Save user message
    await supabase.from('chat_messages').insert({
      session_id: sessionId,
      role: 'user',
      content: message,
    });

    // Get conversation history (last 4 turns)
    const { data: history } = await supabase
      .from('chat_messages')
      .select('role, content')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })
      .limit(8); // 4 turns = 8 messages (user + assistant)

    const conversationHistory = (history || []).slice(-8).map(m => ({
      role: m.role,
      content: m.content,
    }));

    let answer: string;
    let citedResourceIds: string[] = [];

    try {
      // Step 1: Embed the question
      const queryEmbedding = await embedText(message);

      // Step 2: Retrieve top-k chunks (subject-scoped)
      const { data: chunks, error: searchError } = await supabase.rpc('match_resource_chunks', {
        query_embedding: queryEmbedding,
        match_threshold: 0.3,
        match_count: 8,
        filter_subject_id: effectiveSubjectId,
      });

      if (searchError) throw searchError;

      // Get resource titles for context
      const resourceIds = [...new Set((chunks || []).map((c: { resource_id: string }) => c.resource_id))];
      const { data: resources } = await supabase
        .from('resources')
        .select('id, title')
        .in('id', resourceIds.length > 0 ? resourceIds : ['none']);

      const resourceMap = new Map(
        (resources || []).map(r => [r.id, r.title])
      );

      const contextChunks = (chunks || []).map((c: { content: string; resource_id: string }) => ({
        content: c.content,
        resourceId: c.resource_id,
        resourceTitle: resourceMap.get(c.resource_id) || 'Unknown Resource',
      }));

      // Step 3: Generate grounded answer
      const result = await generateAnswer(message, contextChunks, conversationHistory);
      answer = result.answer;
      citedResourceIds = result.citedResourceIds;

    } catch (aiError) {
      console.error('RAG pipeline failed:', aiError);
      
      // Fallback: keyword search + honest notice (§22)
      let query = supabase
        .from('resources')
        .select('id, title, ai_summary')
        .eq('status', 'ready');
        
      if (effectiveSubjectId) {
        query = query.eq('subject_id', effectiveSubjectId);
      }
      
      const { data: keywordResults } = await query
        .or(`title.ilike.%${message}%,ai_summary.ilike.%${message}%`)
        .limit(5);

      if (keywordResults && keywordResults.length > 0) {
        answer = `⚠️ AI grounding is temporarily unavailable — showing keyword matches:\n\n${
          keywordResults.map(r => `• **${r.title}**: ${r.ai_summary || 'No summary available'}`).join('\n')
        }`;
        citedResourceIds = keywordResults.map(r => r.id);
      } else {
        answer = "I couldn't find any relevant resources for this question. The AI grounding service is temporarily unavailable. Please try again later.";
      }
    }

    // Save assistant message
    await supabase.from('chat_messages').insert({
      session_id: sessionId,
      role: 'assistant',
      content: answer,
      cited_resource_ids: citedResourceIds,
    });

    return NextResponse.json({
      session_id: sessionId,
      answer,
      cited_resource_ids: citedResourceIds,
    });

  } catch (error) {
    console.error('Chat error:', error);
    return NextResponse.json({ error: 'Chat failed' }, { status: 500 });
  }
}
