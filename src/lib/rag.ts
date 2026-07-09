import { getAllCareers } from './careers'
import type { Career } from '@/types/career'

function extractChars(text: string): string[] {
  const chars: string[] = []
  for (const ch of text.toLowerCase()) {
    if (/[\u4e00-\u9fff]/.test(ch)) chars.push(ch)
  }
  return chars
}

function extractNgrams(text: string): Map<string, number> {
  const chars = extractChars(text)
  const freqs = new Map<string, number>()
  for (const ch of chars) freqs.set(ch, (freqs.get(ch) ?? 0) + 1)
  for (let i = 0; i < chars.length - 1; i++) {
    const bg = chars[i]! + chars[i + 1]!
    freqs.set(bg, (freqs.get(bg) ?? 0) + 1)
  }
  return freqs
}

function buildDocumentText(career: Career): string {
  const parts: string[] = [
    career.name, career.nameEn ?? '', career.tagline, career.overview,
    career.categoryPath.discipline.name, career.categoryPath.school.name,
    career.categoryPath.major.name, career.suggestion.summary,
    career.suggestion.notForYou ?? '',
    ...(career.responsibilities ?? []), ...(career.suggestion.skillsRequired ?? []),
    ...(career.suggestion.personalityFit ?? []), ...(career.tags ?? []),
    ...(career.certifications ?? []),
  ]
  if (career.salaryRange) parts.push(career.salaryRange.junior, career.salaryRange.senior, career.salaryRange.source)
  return parts.filter(Boolean).join(' ')
}

export interface IndexedCareer {
  slug: string; name: string; tagline: string; nameEn: string
  categoryPath: Career['categoryPath']; salaryRange: Career['salaryRange']
  educationRequired: Career['educationRequired']; tags: string[]; overview: string
}

interface IndexEntry extends IndexedCareer { vector: Map<string, number> }

let index: IndexEntry[] | null = null

function getOrBuildIndex(): IndexEntry[] {
  if (index) return index
  const careers = getAllCareers()
  const df = new Map<string, number>()
  const docFreqs: { freqs: Map<string, number>; career: Career }[] = []
  for (const c of careers) {
    const freqs = extractNgrams(buildDocumentText(c))
    docFreqs.push({ freqs, career: c })
    const seen = new Set<string>()
    for (const t of freqs.keys()) { if (!seen.has(t)) { seen.add(t); df.set(t, (df.get(t) ?? 0) + 1) } }
  }
  const N = careers.length
  index = docFreqs.map(({ freqs, career: c }) => {
    const vector = new Map<string, number>()
    for (const [t, tf] of freqs) vector.set(t, tf * (Math.log((N + 1) / ((df.get(t) ?? 0) + 1)) + 1))
    let norm = 0; for (const v of vector.values()) norm += v * v; norm = Math.sqrt(norm)
    if (norm > 0) for (const [t, v] of vector) vector.set(t, v / norm)
    return { slug: c.slug, name: c.name, tagline: c.tagline, nameEn: c.nameEn ?? '', categoryPath: c.categoryPath, salaryRange: c.salaryRange, educationRequired: c.educationRequired, tags: c.tags, overview: c.overview, vector }
  })
  return index
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  const [smaller, larger] = a.size < b.size ? [a, b] : [b, a]
  let dot = 0
  for (const [t, v] of smaller) { const o = larger.get(t); if (o !== undefined) dot += v * o }
  return dot
}

export interface RAGResult {
  slug: string; name: string; tagline: string; nameEn: string
  categoryPath: Career['categoryPath']; salaryRange: Career['salaryRange']
  educationRequired: Career['educationRequired']; tags: string[]; overview: string; score: number
}

export function searchRAG(query: string, topK = 5): RAGResult[] {
  if (!query.trim()) return []
  const docs = getOrBuildIndex()
  const qf = extractNgrams(query)
  const N = docs.length
  const qv = new Map<string, number>()
  for (const [t, tf] of qf) {
    let dc = 0; for (const d of docs) { if (d.vector.has(t)) dc++ }
    qv.set(t, tf * (Math.log((N + 1) / (dc + 1)) + 1))
  }
  let qn = 0; for (const v of qv.values()) qn += v * v; qn = Math.sqrt(qn)
  if (qn > 0) for (const [t, v] of qv) qv.set(t, v / qn)
  return docs.map(d => ({
    slug: d.slug, name: d.name, tagline: d.tagline, nameEn: d.nameEn,
    categoryPath: d.categoryPath, salaryRange: d.salaryRange, educationRequired: d.educationRequired,
    tags: d.tags, overview: d.overview, score: cosineSimilarity(qv, d.vector),
  })).sort((a, b) => b.score - a.score).slice(0, topK)
}

export type AnswerMode = 'local' | 'llm'
export interface RAGAnswer { query: string; answer: string; sources: RAGResult[]; mode: AnswerMode }

export function generateLocalAnswer(query: string, results: RAGResult[]): RAGAnswer {
  if (!results.length) return { query, answer: `抱歉，没有找到与「${query}」相关的职业信息。`, sources: [], mode: 'local' }
  const t = results[0]!
  const l: string[] = [`根据语义检索，与「${query}」最匹配的职业是 **${t.name}**（匹配度 ${(t.score * 100).toFixed(0)}%）。`, '', `> ${t.tagline}`, '']
  l.push(`- **学科领域**：${t.categoryPath.discipline.name} › ${t.categoryPath.school.name} › ${t.categoryPath.major.name}`)
  if (t.salaryRange) l.push(`- **薪资范围**：初级 ${t.salaryRange.junior} | 资深 ${t.salaryRange.senior}`)
  if (t.educationRequired) l.push(`- **学历要求**：${t.educationRequired}`)
  if (t.tags.length) l.push(`- **标签**：${t.tags.join('、')}`)
  l.push('', t.overview.length > 250 ? t.overview.slice(0, 250) + '……' : t.overview)
  if (results.length > 1) {
    l.push('', '**其他相关职业：**')
    for (let i = 1; i < Math.min(results.length, 4); i++) l.push(`- ${results[i]!.name}（匹配度 ${(results[i]!.score * 100).toFixed(0)}%）`)
  }
  return { query, answer: l.join('\n'), sources: results, mode: 'local' }
}

export async function generateLLMAnswer(query: string, results: RAGResult[]): Promise<RAGAnswer> {
  const key = process.env.Deepseek_api_key
  if (!key || key === '' || !results.length) return generateLocalAnswer(query, results)

  const ctx = results.slice(0, 5).map((r, i) =>
    `[${i + 1}] ${r.name}（${r.nameEn}）\n学科：${r.categoryPath.discipline.name} › ${r.categoryPath.school.name} › ${r.categoryPath.major.name}\n薪资：初级 ${r.salaryRange?.junior ?? '未知'} | 资深 ${r.salaryRange?.senior ?? '未知'}\n学历要求：${r.educationRequired ?? '不限'}\n概述：${r.overview.slice(0, 300)}\n标签：${r.tags.join('、')}`
  ).join('\n\n')

  try {
    const { default: OpenAI } = await import('openai')
    const client = new OpenAI({ apiKey: key, baseURL: 'https://api.deepseek.com' })
    const r = await client.chat.completions.create({
      model: 'deepseek-chat',
      max_tokens: 500,
      temperature: 0.7,
      messages: [
        { role: 'system', content: '你是一个职业规划助手。基于检索到的职业信息用中文回答。要求：直接有用，引用具体数据，对比推荐，不编造。回答控制在4-6句。' },
        { role: 'user', content: `检索到的职业信息：\n\n${ctx}\n\n用户问题：${query}` }
      ]
    })
    return {
      query,
      answer: r.choices[0]?.message?.content ?? generateLocalAnswer(query, results).answer,
      sources: results,
      mode: 'llm'
    }
  } catch {
    return generateLocalAnswer(query, results)
  }
}

export function resetRAGIndex(): void { index = null }

