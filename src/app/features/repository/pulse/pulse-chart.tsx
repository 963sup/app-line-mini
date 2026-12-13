import * as m from '@/app/i18n/generated/messages.js'
import { useMemo, useState } from 'react'
import { barY, defineChart } from '@tanstack/charts'
import { Chart } from '@tanstack/charts/react'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'

export default function PulseChart({ daily }: { daily: { date: string; count: number }[] }) {
  const [days, setDays] = useState(daily.length)
  const definition = useMemo(
    () =>
      defineChart({
        marks: [barY(daily.slice(-days), { x: 'date', y: 'count' })],
        scales: {
          x: {
            scale: () => scaleBand<string>().padding(0.16),
            axis: { ticks: { format: (date) => String(date).slice(5) } },
          },
          y: { scale: scaleLinear, nice: true, grid: true, axis: { label: m.closure_axis() } },
        },
        tooltip,
      }),
    [daily, days],
  )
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
      <Chart definition={definition} height={220} ariaLabel={m.daily_issue_closures()} />
      <ol className="sr-only">
        {daily.slice(-days).map((day) => (
          <li key={day.date}>{m.date_count({ date: day.date, count: day.count })}</li>
        ))}
      </ol>
    </>
  )
}
