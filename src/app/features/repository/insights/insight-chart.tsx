import * as m from '@/app/i18n/generated/messages.js'
import { formatDate, formatNumber } from '@/app/i18n/formatting'
import { useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/shadcn/components/ui/chart'
import { Button } from '@/shadcn/components/ui/button'

export type InsightRow = { day: string } & Record<string, string | number | null>
export type InsightUnit = 'count' | 'people' | 'documents' | 'commits' | 'ms'
export type InsightSeries = {
  key: string
  label: string
  unit?: InsightUnit
  /** Negative bars represent removals; display their magnitude in the data table and tooltip. */
  magnitude?: boolean
  tone?: 'primary' | 'blue' | 'green' | 'amber' | 'red'
}

const swatches = {
  primary: 'bg-foreground',
  blue: 'bg-blue-600 dark:bg-blue-400',
  green: 'bg-emerald-600 dark:bg-emerald-400',
  amber: 'bg-amber-600 dark:bg-amber-400',
  red: 'bg-rose-600 dark:bg-rose-400',
} as const

const colors = {
  primary: { light: 'var(--foreground)', dark: 'var(--foreground)' },
  blue: { light: 'var(--color-blue-600)', dark: 'var(--color-blue-400)' },
  green: { light: 'var(--color-emerald-600)', dark: 'var(--color-emerald-400)' },
  amber: { light: 'var(--color-amber-600)', dark: 'var(--color-amber-400)' },
  red: { light: 'var(--color-rose-600)', dark: 'var(--color-rose-400)' },
} as const

/** Format UTC bucket labels without changing the source's date boundaries. */
function dateLabel(day: string, full = false) {
  return formatDate(new Date(day + 'T00:00:00Z'), {
    timeZone: 'UTC',
    ...(full
      ? { dateStyle: 'medium' as const }
      : { month: 'short' as const, day: 'numeric' as const }),
  })
}

function valueLabel(value: number | null, item: InsightSeries) {
  if (value === null) return '—'
  const amount = item.magnitude ? Math.abs(value) : value
  const singular = Math.abs(amount) === 1
  const units = {
    count: singular ? m.insight_event_unit() : m.insight_count_unit(),
    people: singular ? m.insight_person_unit() : m.insight_people_unit(),
    documents: singular ? m.insight_document_singular() : m.insight_document_unit(),
    commits: singular ? m.insight_commit_singular() : m.insight_commits_unit(),
    ms: 'ms',
  }
  return formatNumber(amount) + (item.unit ? ' ' + units[item.unit] : '')
}

/** A single repository-insight chart primitive. It never fills gaps or changes aggregation;
 * callers provide ordered UTC buckets and authorized metrics. Keep the complete values available
 * as a native table, independent of visual filters and pointer interaction.
 */
export function InsightChart({
  title,
  rows,
  series,
  kind = 'bar',
  compact = false,
  diverging = false,
  selected,
  onSelect,
}: {
  title: string
  rows: readonly InsightRow[]
  series: readonly InsightSeries[]
  kind?: 'bar' | 'line' | 'area'
  compact?: boolean
  diverging?: boolean
  selected?: string
  onSelect?: (day: string) => void
}) {
  const [hidden, setHidden] = useState<string[]>([])
  const [tableOpen, setTableOpen] = useState(false)
  const visible = series.filter((item) => !hidden.includes(item.key))
  const config: ChartConfig = Object.fromEntries(
    series.map((item) => [item.key, { label: item.label, theme: colors[item.tone ?? 'primary'] }]),
  )
  const hasData = rows.some((row) => visible.some((item) => typeof row[item.key] === 'number'))
  const axes = (
    <>
      <CartesianGrid vertical={false} />
      <XAxis
        dataKey="day"
        tickLine={false}
        axisLine={false}
        tickFormatter={(day) => dateLabel(String(day))}
        minTickGap={20}
        interval="preserveStartEnd"
      />
      <YAxis
        allowDecimals={false}
        tickFormatter={(value) => formatNumber(Number(value))}
        tickLine={false}
        axisLine={false}
        width={44}
        domain={diverging ? ['auto', 'auto'] : [0, 'auto']}
      />
      {diverging && <ReferenceLine y={0} stroke="var(--muted-foreground)" />}
      {selected && <ReferenceLine x={selected} stroke="var(--foreground)" strokeDasharray="4 3" />}
      <ChartTooltip
        content={
          <ChartTooltipContent
            labelFormatter={(label) => (typeof label === 'string' ? dateLabel(label, true) : label)}
            formatter={(value, name) => {
              const item = series.find((entry) => entry.key === String(name))
              if (!item || typeof value !== 'number') return null
              return (
                <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                  <span>{item.label}</span>
                  <span className="font-mono tabular-nums">{valueLabel(value, item)}</span>
                </div>
              )
            }}
          />
        }
      />
    </>
  )
  const data = [...rows]
  const margin = { top: 8, right: 12, left: 0, bottom: 4 }
  return (
    <article aria-label={title} className="grid min-w-0 gap-3 ui-panel">
      <h3 className={compact ? 'text-sm font-medium' : 'font-semibold'}>{title}</h3>
      {series.length > 1 && (
        <div role="group" aria-label={m.insight_chart_series()} className="flex flex-wrap gap-1">
          {series.map((item) => (
            <Button
              key={item.key}
              size="sm"
              variant={hidden.includes(item.key) ? 'ghost' : 'outline'}
              aria-pressed={!hidden.includes(item.key)}
              disabled={!hidden.includes(item.key) && visible.length === 1}
              onClick={() =>
                setHidden((previous) =>
                  previous.includes(item.key)
                    ? previous.filter((key) => key !== item.key)
                    : [...previous, item.key],
                )
              }
            >
              <span
                aria-hidden="true"
                className={'size-2 rounded-sm ' + swatches[item.tone ?? 'primary']}
              />
              {item.label}
            </Button>
          ))}
        </div>
      )}
      {hasData ? (
        <ChartContainer
          config={config}
          className={
            compact ? 'h-40 w-full min-w-0 aspect-auto' : 'h-56 w-full min-w-0 aspect-auto sm:h-64'
          }
          aria-label={title}
          data-insight-chart={kind}
        >
          {kind === 'bar' ? (
            <BarChart
              data={data}
              margin={margin}
              stackOffset={diverging ? 'sign' : 'none'}
              accessibilityLayer
            >
              {axes}
              {visible.map((item) => (
                <Bar
                  key={item.key}
                  dataKey={item.key}
                  name={item.key}
                  fill={'var(--color-' + item.key + ')'}
                  stackId={diverging ? 'changes' : undefined}
                  isAnimationActive={false}
                  maxBarSize={48}
                  onClick={
                    onSelect
                      ? (_entry, index) => {
                          const day = data[index]?.day
                          if (day !== undefined) onSelect(day)
                        }
                      : undefined
                  }
                  className={onSelect ? 'cursor-pointer' : undefined}
                />
              ))}
            </BarChart>
          ) : kind === 'area' ? (
            <AreaChart data={data} margin={margin} accessibilityLayer>
              {axes}
              {visible.map((item) => (
                <Area
                  key={item.key}
                  dataKey={item.key}
                  name={item.key}
                  type="linear"
                  stroke={'var(--color-' + item.key + ')'}
                  fill={'var(--color-' + item.key + ')'}
                  fillOpacity={0.16}
                  connectNulls={false}
                  dot={{ r: 2 }}
                  isAnimationActive={false}
                />
              ))}
            </AreaChart>
          ) : (
            <LineChart data={data} margin={margin} accessibilityLayer>
              {axes}
              {visible.map((item, index) => (
                <Line
                  key={item.key}
                  dataKey={item.key}
                  name={item.key}
                  type="linear"
                  stroke={'var(--color-' + item.key + ')'}
                  strokeWidth={2}
                  strokeDasharray={index % 2 ? '5 3' : undefined}
                  connectNulls={false}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          )}
        </ChartContainer>
      ) : (
        <p className="text-sm text-muted-foreground">{m.insight_no_observations()}</p>
      )}
      <details onToggle={(event) => setTableOpen(event.currentTarget.open)}>
        <summary className="cursor-pointer text-sm text-muted-foreground">
          {m.insight_data_table()}
        </summary>
        {tableOpen && (
          <div className="mt-2 overflow-x-auto">
            <table aria-label={title} className="w-full text-left text-xs">
              <caption className="text-left text-xs text-muted-foreground pb-2">
                {m.insight_data_table_note()}
              </caption>
              <thead>
                <tr className="border-b">
                  <th scope="col" className="p-2">
                    {m.insight_date()}
                  </th>
                  {series.map((item) => (
                    <th key={item.key} scope="col" className="p-2 text-right">
                      {item.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.day} data-day={row.day} className="border-b">
                    <th scope="row" className="p-2 font-normal whitespace-nowrap">
                      {dateLabel(row.day, true)}
                    </th>
                    {series.map((item) => {
                      const value = row[item.key]
                      return (
                        <td
                          key={item.key}
                          data-series={item.key}
                          className="p-2 text-right tabular-nums"
                          data-value={
                            typeof value === 'number'
                              ? item.magnitude
                                ? Math.abs(value)
                                : value
                              : undefined
                          }
                          title={value === null ? m.insight_unknown_value() : undefined}
                        >
                          {valueLabel(typeof value === 'number' ? value : null, item)}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </article>
  )
}
