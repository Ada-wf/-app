import { type NextRequest, NextResponse } from 'next/server'
import { searchRAG, generateLLMAnswer } from '@/lib/rag'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const query = body?.query
    if (!query || typeof query !== 'string' || query.trim().length < 2) {
      return NextResponse.json({ error: { code: 'INVALID_QUERY', message: '搜索词至少 2 个字符' } }, { status: 400 })
    }
    const results = searchRAG(query.trim(), 5)
    const answer = await generateLLMAnswer(query.trim(), results)
    return NextResponse.json({
      ...answer,
      sources: answer.sources.map(s => ({ ...s, score: Math.round(s.score * 100) / 100 }))
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('RAG error:', msg)
    return NextResponse.json({ error: { code: 'INTERNAL_ERROR', message: msg } }, { status: 500 })
  }
}
