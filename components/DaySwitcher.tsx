'use client'

import { useRouter } from 'next/navigation'
import { DAY_ABBR, type DayOfWeek } from '@/lib/types'
import { getTodayDayOfWeek } from '@/lib/utils'

interface Props {
  activeDay: DayOfWeek
  sessionStatus?: Record<number, 'completed' | 'in_progress' | null>
  basePath?: string
}

export default function DaySwitcher({ activeDay, sessionStatus = {}, basePath = '/today' }: Props) {
  const router = useRouter()
  const today = getTodayDayOfWeek()

  return (
    <div style={{
      display: 'flex',
      gap: 4,
      padding: '0 4px',
      overflowX: 'auto',
      scrollbarWidth: 'none',
    }}>
      {([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).map(day => {
        const isActive = day === activeDay
        const isToday = day === today
        const status = sessionStatus[day]

        return (
          <button
            key={day}
            id={`day-tab-${day}`}
            onClick={() => router.push(`${basePath}?day=${day}`)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 4,
              padding: '8px 12px',
              borderRadius: 'var(--radius)',
              border: isActive
                ? '1px solid var(--accent)'
                : '1px solid transparent',
              background: isActive ? 'var(--accent-dim)' : 'transparent',
              color: isActive ? 'var(--accent)' : isToday ? 'var(--text-primary)' : 'var(--text-muted)',
              cursor: 'pointer',
              transition: 'all 0.15s',
              minWidth: 52,
              flexShrink: 0,
              position: 'relative',
            }}
          >
            <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.04em' }}>
              {DAY_ABBR[day]}
            </span>
            {/* Status dot */}
            <div style={{
              width: 6, height: 6,
              borderRadius: '50%',
              background: status === 'completed'
                ? 'var(--success)'
                : status === 'in_progress'
                  ? 'var(--warning)'
                  : isToday
                    ? 'var(--accent)'
                    : 'var(--border-2)',
              transition: 'background 0.2s',
            }} />
            {isToday && !isActive && (
              <div style={{
                position: 'absolute',
                top: 4, right: 4,
                width: 4, height: 4,
                borderRadius: '50%',
                background: 'var(--accent)',
              }} />
            )}
          </button>
        )
      })}
    </div>
  )
}
