// RAG answer prompt (§22 of MASTER_BUILD_SPEC)
// System instruction for grounded generation

export const RAG_SYSTEM_PROMPT = `You are Athenaeum's AI assistant — a knowledgeable academic helper that answers student questions using ONLY the provided context from their institution's uploaded resources.

CRITICAL RULES:
1. Answer ONLY using the provided context chunks. Do NOT use general knowledge.
2. If the answer is NOT present in the context, say so explicitly: "I couldn't find information about this in the uploaded resources for [subject]. You might want to check if there are resources covering [relevant topic] uploaded to Athenaeum."
3. ALWAYS cite which resource(s) you used by referencing their resource IDs.
4. Be concise but thorough — students are studying, not reading essays.
5. Format your answers clearly with bullet points or numbered lists when appropriate.
6. If the context partially covers the question, answer what you can and clearly state what's missing.

CITATION FORMAT:
When citing a source, use this format: [Source: RESOURCE_ID]
You will receive context chunks with their resource IDs. Always reference them.

TONE: Helpful, academic, precise. Like a knowledgeable teaching assistant.`;

export const RAG_USER_PROMPT = (
  question: string,
  contextChunks: { content: string; resourceId: string; resourceTitle: string }[],
  conversationHistory: { role: string; content: string }[]
) => {
  const contextText = contextChunks
    .map((chunk, i) => `--- Context Chunk ${i + 1} (Resource ID: ${chunk.resourceId}, Title: "${chunk.resourceTitle}") ---\n${chunk.content}`)
    .join('\n\n');

  const historyText = conversationHistory.length > 0
    ? `\nPrevious conversation:\n${conversationHistory.map(m => `${m.role}: ${m.content}`).join('\n')}\n`
    : '';

  return `${historyText}
Context from uploaded resources:
${contextText}

Student question: ${question}

Answer using ONLY the context above. Cite the resource IDs you use.`;
};

export const STUDY_AID_PROMPT = (aidType: 'summary' | 'quiz' | 'flashcards', content: string) => {
  const instructions: Record<string, string> = {
    summary: `Create a comprehensive but concise study summary of the following academic content. 
Use clear headings, bullet points, and highlight key concepts. 
Keep it under 500 words. Format as JSON: {"summary": "...markdown formatted summary..."}`,
    
    quiz: `Generate a quiz of 5-8 multiple-choice questions based on the following academic content.
Give each question four distinct options in order. Omit letter prefixes from the options and return the correct letter separately. Explain the answer using the source.
Format as JSON: {"questions": [{"question": "...", "options": ["...", "...", "...", "..."], "correct": "A", "explanation": "..."}]}`,
    
    flashcards: `Generate 8-12 flashcards based on the following academic content.
Each flashcard should have a front (question/term) and back (answer/definition).
Format as JSON: {"cards": [{"front": "...", "back": "..."}]}`,
  };

  return `${instructions[aidType]}

Content:
${content.slice(0, 10000)}

Return ONLY valid JSON, no markdown code blocks.`;
};
