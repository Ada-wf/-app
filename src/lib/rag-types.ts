// ─── Shared types for RAG — safe for client-side import ────────────────

/**
 * Source of a RAG search result.
 * Inlined from Career fields to avoid importing server-only modules.
 */
export interface RAGResult {
  slug: string
  name: string
  tagline: string
  nameEn: string
  categoryPath: {
    discipline: { id: string; name: string }
    school: { id: string; name: string }
    major: { id: string; name: string }
  }
  salaryRange?: { junior: string; senior: string; source: string }
  educationRequired?: string
  tags: string[]
  overview: string
  score: number
}

export type AnswerMode = 'local' | 'llm'

export interface RAGAnswer {
  query: string
  answer: string
  sources: RAGResult[]
  mode: AnswerMode
}
