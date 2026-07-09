'use client'

import Link from 'next/link'
import { Building2, GraduationCap, ArrowRight } from 'lucide-react'
import type { DisciplineCategory } from '@/types/category'

interface Props {
  discipline: DisciplineCategory
}

export function MindMapWrapper({ discipline }: Props) {
  const totalSchools = discipline.schools.length
  const totalMajors = discipline.schools.reduce((sum, s) => sum + s.majors.length, 0)

  return (
    <div>
      {/* Stats bar */}
      <div className="flex flex-wrap gap-3 mb-8">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
          <Building2 className="w-4 h-4" />
          {totalSchools} 个学院
        </span>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
          <GraduationCap className="w-4 h-4" />
          {totalMajors} 个专业
        </span>
      </div>

      {/* Schools as sections */}
      <div className="space-y-6">
        {discipline.schools.map((school) => (
          <section key={school.id} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
            {/* School header */}
            <div className="flex items-center gap-2 px-5 py-3.5 border-b border-[var(--border)] bg-[var(--color-primary)]/[0.03]">
              <Building2 className="w-5 h-5 shrink-0" style={{ color: discipline.color }} />
              <h2 className="text-base font-bold">{school.name}</h2>
              <span className="text-xs text-[var(--text-secondary)] ml-auto">
                {school.majors.length} 个专业
              </span>
            </div>
            {/* Majors grid */}
            <div className="divide-y divide-[var(--border)]">
              {school.majors.map((major) => (
                <Link
                  key={major.id}
                  href={`/search?major=${major.id}`}
                  className="flex items-center gap-3 px-5 py-4 hover:bg-[var(--color-primary)]/[0.02] transition-colors group"
                >
                  <GraduationCap className="w-5 h-5 shrink-0 text-[var(--text-secondary)]" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium group-hover:text-[var(--color-primary)] transition-colors">
                        {major.name}
                      </span>
                      <span className="text-xs text-[var(--text-secondary)]">
                        {major.careerSlugs.length} 个职业
                      </span>
                    </div>
                    {major.description && (
                      <p className="text-xs text-[var(--text-secondary)]/70 mt-0.5 truncate">{major.description}</p>
                    )}
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--text-secondary)] group-hover:text-[var(--color-primary)] group-hover:translate-x-0.5 transition-all shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
