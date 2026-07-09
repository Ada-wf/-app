'use client'

import { useState, useRef } from 'react'
import { Bot, Send, Loader2, ChevronDown, ChevronUp, ExternalLink, Sparkles } from 'lucide-react'
import Link from 'next/link'
import type { RAGAnswer } from '@/lib/rag-types'

interface Message {
  id: string
  query: string
  answer: RAGAnswer
  timestamp: number
}

export function RagPanel({ initialQuery }: { initialQuery?: string }) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState(initialQuery ?? '')
  const [loading, setLoading] = useState(false)
  const [expandedSources, setExpandedSources] = useState<Set<string>>(new Set())
  const listRef = useRef<HTMLDivElement>(null)

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const q = input.trim()
    if (!q || loading) return

    setLoading(true)
    const msgId = `msg-${Date.now()}`

    try {
      const res = await fetch('/api/rag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      })
      if (!res.ok) throw new Error('请求失败')
      const data: RAGAnswer = await res.json()

      setMessages(prev => [...prev, { id: msgId, query: q, answer: data, timestamp: Date.now() }])
      setInput('')
    } catch {
      setMessages(prev => [...prev, {
        id: msgId, query: q,
        answer: { query: q, answer: '抱歉，检索出错了，请稍后再试。', sources: [], mode: 'local' },
        timestamp: Date.now()
      }])
    } finally {
      setLoading(false)
      setTimeout(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }), 100)
    }
  }

  const toggleSources = (id: string) => {
    setExpandedSources(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-5 py-3 border-b border-[var(--border)] bg-[var(--bg)]/50">
        <Bot className="w-5 h-5 text-[var(--color-primary)]" />
        <span className="font-semibold text-sm">AI 职业问答</span>
        <span className="ml-auto text-xs text-[var(--text-secondary)]">基于 RAG 语义检索</span>
      </div>

      {/* Messages */}
      <div ref={listRef} className="overflow-y-auto max-h-[500px] p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center py-8 text-sm text-[var(--text-secondary)]">
            <Sparkles className="w-8 h-8 mx-auto mb-3 text-[var(--color-primary)]/50" />
            <p className="font-medium mb-1">用自然语言问你想了解的职业方向</p>
            <p className="text-xs text-[var(--text-secondary)]/70 mt-1">试试：&ldquo;学计算机适合做什么工作？&rdquo;</p>
          </div>
        )}

        {messages.map(msg => (
          <div key={msg.id} className="space-y-2">
            {/* User query */}
            <div className="flex justify-end">
              <div className="max-w-[80%] px-4 py-2.5 rounded-2xl bg-[var(--color-primary)] text-white text-sm">
                {msg.query}
              </div>
            </div>

            {/* AI answer */}
            <div className="flex gap-2">
              <div className="w-7 h-7 rounded-full bg-[var(--color-primary)]/10 flex items-center justify-center flex-shrink-0 mt-1">
                <Bot className="w-4 h-4 text-[var(--color-primary)]" />
              </div>
              <div className="max-w-[85%] px-4 py-2.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)] text-sm leading-relaxed whitespace-pre-wrap">
                {msg.answer.answer}
              </div>
            </div>

            {/* Sources toggle */}
            {msg.answer.sources.length > 0 && (
              <div className="ml-9">
                <button
                  onClick={() => toggleSources(msg.id)}
                  className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--color-primary)] transition-colors"
                >
                  {expandedSources.has(msg.id) ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  {msg.answer.sources.length} 个检索来源 {msg.answer.mode === 'local' ? '(本地模式)' : '(AI 模式)'}
                </button>
                {expandedSources.has(msg.id) && (
                  <div className="mt-2 space-y-1.5">
                    {msg.answer.sources.map(s => (
                      <Link
                        key={s.slug}
                        href={`/career/${s.slug}`}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--color-primary)]/30 transition-colors group"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{s.name}</p>
                          <p className="text-xs text-[var(--text-secondary)] truncate">
                            {s.categoryPath.discipline.name} · {s.categoryPath.major.name}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 ml-2 flex-shrink-0">
                          <span className="text-xs text-[var(--text-secondary)]">{(s.score * 100).toFixed(0)}%</span>
                          <ExternalLink className="w-3.5 h-3.5 text-[var(--text-secondary)] group-hover:text-[var(--color-primary)] transition-colors" />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {/* Loading */}
        {loading && (
          <div className="flex gap-2">
            <div className="w-7 h-7 rounded-full bg-[var(--color-primary)]/10 flex items-center justify-center flex-shrink-0">
              <Bot className="w-4 h-4 text-[var(--color-primary)]" />
            </div>
            <div className="px-4 py-2.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)]">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--text-secondary)]" />
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="border-t border-[var(--border)] p-3 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="输入你想了解的职业方向..."
          disabled={loading}
          className="flex-1 px-4 py-2 text-sm rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--text)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--color-primary)] transition-colors disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-4 py-2 rounded-xl bg-[var(--color-primary)] text-white text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1.5"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          发送
        </button>
      </form>
    </div>
  )
}

