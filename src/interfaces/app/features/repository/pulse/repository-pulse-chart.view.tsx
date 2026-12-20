import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import { InsightChart } from '../insights/repository-insight-chart.view'

export default function PulseChart({
  daily,
  opened,
}: {
  opened: ReadonlyArray<{ at: number }>
  daily: Array<{ date: string; count: number }>
}) {
  const created = new Map<string, number>()
  for (const { at } of opened) {
    const day = new Date(at).toISOString().slice(0, 10)
    created.set(day, (created.get(day) ?? 0) + 1)
  }
  const [days, setDays] = useState(daily.length)
  return (
    <>
      {daily.length > 1 && (
        <div className="grid gap-2">
          <p className="text-sm">{m.show_recent_days({ count: days })}</p>
          <input
            type="range"
            aria-label={m.chart_days()}
            aria-valuetext={m.recent_days({ count: days })}
            className="h-8 w-full cursor-pointer accent-primary focus-visible:outline-2"
            min={1}
            max={daily.length}
            step={1}
            value={days}
            onChange={(event) => setDays(event.currentTarget.valueAsNumber)}
          />
        </div>
      )}
      <InsightChart
        title={m.daily_issue_changes()}
        rows={daily
          .slice(-days)
          .map((day) => ({ day: day.date, opened: created.get(day.date) ?? 0, count: day.count }))}
        series={[
          { key: 'opened', label: m.pulse_new_issues(), unit: 'count', tone: 'green' },
          { key: 'count', label: m.closure_axis(), unit: 'count', tone: 'blue' },
        ]}
      />
    </>
  )
}
