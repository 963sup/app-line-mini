import * as m from '@/app/i18n/generated/messages.js'
import { useState } from 'react'
import { InsightChart } from '../insights/insight-chart'

export default function PulseChart({ daily }: { daily: { date: string; count: number }[] }) {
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
        title={m.daily_issue_closures()}
        rows={daily.slice(-days).map((day) => ({ day: day.date, count: day.count }))}
        series={[{ key: 'count', label: m.closure_axis(), unit: 'count', tone: 'blue' }]}
      />
    </>
  )
}
