import { Button } from '@/shadcn/components/ui/button'
import { useMemo, useRef, useState } from 'react'
import { useRanger } from '@tanstack/react-ranger'
import { barY, defineChart } from '@tanstack/charts'
import { Chart } from '@tanstack/charts/react'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'

export default function PulseChart({ daily }: { daily: { date: string; count: number }[] }) {
  const track = useRef<HTMLDivElement>(null)
  const [days, setDays] = useState(daily.length)
  const ranger = useRanger({
    getRangerElement: () => track.current,
    min: 1,
    max: daily.length,
    values: [days],
    stepSize: 1,
    onChange: ({ sortedValues }) => setDays(sortedValues[0]!),
  })
  const handle = ranger.handles()[0]!
  const definition = useMemo(
    () =>
      defineChart({
        marks: [barY(daily.slice(-days), { x: 'date', y: 'count' })],
        scales: {
          x: {
            scale: () => scaleBand<string>().padding(0.16),
            axis: { ticks: { format: (date) => String(date).slice(5) } },
          },
          y: { scale: scaleLinear, nice: true, grid: true, axis: { label: '關閉次數' } },
        },
        tooltip,
      }),
    [daily, days],
  )
  return (
    <>
      {daily.length > 1 && (
        <div className="grid gap-2">
          <p className="text-sm">顯示最近 {days} 天</p>
          <div className="px-4">
            <div ref={track} className="relative mb-3 h-2 rounded-full bg-muted">
              <Button
                type="button"
                role="slider"
                aria-label="圖表顯示天數"
                aria-valuemin={1}
                aria-valuemax={daily.length}
                aria-valuenow={handle.value}
                aria-valuetext={`最近 ${handle.value} 天`}
                className="absolute top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 touch-none rounded-full border bg-background focus-visible:outline-2"
                style={{ left: `${ranger.getPercentageForValue(handle.value)}%` }}
                onMouseDown={handle.onMouseDownHandler}
                onTouchStart={handle.onTouchStart}
                onKeyDown={(event) => {
                  const { key } = event
                  if (key === 'Home' || key === 'End') {
                    event.preventDefault()
                    setDays(key === 'Home' ? 1 : daily.length)
                  } else if (key === 'ArrowUp' || key === 'ArrowDown') {
                    event.preventDefault()
                    setDays(
                      Math.min(daily.length, Math.max(1, days + (key === 'ArrowUp' ? 1 : -1))),
                    )
                  } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
                    event.preventDefault()
                    handle.onKeyDownHandler(event)
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}
      <Chart definition={definition} height={220} ariaLabel="每日 Issue 關閉次數" />
      <ol className="sr-only">
        {daily.slice(-days).map((day) => (
          <li key={day.date}>
            {day.date} · {day.count} 次
          </li>
        ))}
      </ol>
    </>
  )
}
