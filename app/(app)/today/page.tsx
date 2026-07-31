'use client'

import { Suspense } from 'react'
import TodayPageInner from './TodayPageInner'

export default function TodayPage() {
  return (
    <Suspense fallback={
      <div style={{ padding: '20px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="shimmer" style={{ height: 76, borderRadius: 'var(--radius-lg)' }} />
        ))}
      </div>
    }>
      <TodayPageInner />
    </Suspense>
  )
}
