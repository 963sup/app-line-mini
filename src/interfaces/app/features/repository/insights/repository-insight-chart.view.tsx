import { NativeSelect } from '@/interfaces/shadcn/components/ui/native-select'
import { download } from '@/interfaces/shadcn/lib/download'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { formatDate, formatNumber } from '@/interfaces/app/i18n/i18n-formatting.model'
import { useEffect, useRef, useState } from 'react'
import { Settings } from 'lucide-react'
import { Switch } from '@/interfaces/shadcn/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/interfaces/shadcn/components/ui/dialog'
import { areaY, barY, defineChart, group, lineY, ruleX, ruleY, text } from '@tanstack/charts'
import { Chart } from '@tanstack/charts/react'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'
import { Button } from '@/interfaces/shadcn/components/ui/button'

type InsightRow = { day: string } & Record<string, string | number | null>
export type InsightUnit = 'count' | 'people' | 'documents' | 'lines' | 'commits' | 'ms'
type InsightSeries = {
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
    lines: singular ? m.version_line() : m.version_lines(),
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
  rows: allRows,
  series,
  kind = 'bar',
  compact = false,
  diverging = false,
  selected,
  onSelect,
}: {
  title: string
  rows: ReadonlyArray<InsightRow>
  series: ReadonlyArray<InsightSeries>
  kind?: 'bar' | 'line' | 'area'
  compact?: boolean
  diverging?: boolean
  selected?: string
  onSelect?: (day: string) => void
}) {
  const graph = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const [windowDays, setWindowDays] = useState<[string, string]>()
  const anchor = useRef<number | null>(null)
  const first = windowDays ? allRows.findIndex((r) => r.day === windowDays[0]) : -1
  const last = windowDays ? allRows.findIndex((r) => r.day === windowDays[1]) : -1
  const zoomed = first >= 0 && last >= first
  const rows = zoomed ? allRows.slice(first, last + 1) : allRows
  const [contrast, setContrast] = useState(false)
  const [labels, setLabels] = useState(false)
  const canLabel = kind === 'bar' && series.length === 1
  const pref = 'repository.insights.v1.' + kind
  useEffect(() => {
    try {
      const value = localStorage.getItem(pref)
      setContrast(value?.includes('contrast') ?? false)
      setLabels(value?.includes('labels') ?? false)
    } catch {
      /* Session-only preferences when storage is blocked. */
    }
  }, [pref])
  function saveChartPreferences(nextContrast: boolean, nextLabels: boolean) {
    setContrast(nextContrast)
    setLabels(nextLabels)
    try {
      localStorage.setItem(pref, (nextContrast ? 'contrast' : '') + (nextLabels ? ' labels' : ''))
    } catch {
      /* Storage is optional. */
    }
  }
  const [hidden, setHidden] = useState<Array<string>>([])
  const [tableOpen, setTableOpen] = useState(false)
  const visible = series.filter((item) => !hidden.includes(item.key))
  const lo = zoomed ? first : 0
  const hi = zoomed ? last : allRows.length - 1
  const heights = allRows.map((row) =>
    Math.max(0, ...visible.map((s) => Math.abs(Number(row[s.key] ?? 0)))),
  )
  const peak = Math.max(1, ...heights)
  function indexAt(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    return Math.max(
      0,
      Math.min(
        allRows.length - 1,
        Math.floor(((event.clientX - rect.left) / rect.width) * allRows.length),
      ),
    )
  }
  function selectRange(a: number, b: number) {
    setWindowDays([allRows[Math.min(a, b)].day, allRows[Math.max(a, b)].day])
  }
  const hasData = rows.some((row) => visible.some((item) => typeof row[item.key] === 'number'))
  const data = visible.flatMap((item) =>
    rows.map((row) => {
      const value = row[item.key]
      const tone = colors[item.tone ?? 'primary']
      return {
        day: row.day,
        value: typeof value === 'number' ? value : null,
        item,
        paint: 'light-dark(' + tone.light + ', ' + tone.dark + ')',
      }
    }),
  )
  type Sample = (typeof data)[number]
  const paint = (sample: Sample) => sample.paint
  const channels = { x: 'day', z: (sample: Sample) => sample.item.key } as const
  // A repeated day stacks by default. Only document changes share a signed stack.
  const marks =
    kind === 'bar'
      ? [
          barY(data, {
            ...channels,
            y: 'value',
            fill: paint,
            maxThickness: 48,
            layout: diverging ? undefined : group(),
            stroke: (sample) =>
              selected === sample.day
                ? 'var(--foreground)'
                : contrast
                  ? 'var(--muted-foreground)'
                  : 'none',
            strokeWidth: contrast ? 3 : 2,
          }),
        ]
      : [
          ...(kind === 'area'
            ? [
                areaY(data, {
                  ...channels,
                  y1: 0,
                  y2: 'value',
                  fill: paint,
                  fillOpacity: 0.16,
                }),
              ]
            : []),
          ...visible.map((item, index) =>
            lineY(
              data.filter((sample) => sample.item === item),
              {
                x: 'day',
                y: 'value',
                stroke: paint,
                strokeWidth: contrast ? 3 : 2,
                points: true,
                strokeDasharray: index % 2 ? '5 3' : undefined,
              },
            ),
          ),
        ]
  const definition = defineChart({
    marks: [
      ...marks,
      ...(canLabel && labels
        ? [
            text(
              data.filter((sample) => sample.value !== null),
              {
                x: 'day',
                y: 'value',
                text: (sample) => formatNumber(sample.value!),
                fill: 'var(--foreground)',
                fontSize: 11,
                dy: -7,
              },
            ),
          ]
        : []),
      ...(diverging || kind === 'line' ? [ruleY([0], { stroke: 'var(--muted-foreground)' })] : []),
      ...(selected && rows.some((row) => row.day === selected)
        ? [ruleX([selected], { stroke: 'var(--foreground)', strokeDasharray: '4 3' })]
        : []),
    ],
    theme: {
      foreground: 'var(--foreground)',
      muted: 'var(--muted-foreground)',
      grid: contrast ? 'var(--muted-foreground)' : 'var(--border)',
      background: 'var(--popover)',
    },
    scales: {
      x: {
        scale: scaleBand<string>()
          .domain(rows.map((row) => row.day))
          .padding(0.15),
        axis: { ticks: { format: (day) => dateLabel(day) }, tickLabels: { thin: { minGap: 20 } } },
      },
      y: {
        scale: scaleLinear,
        nice: true,
        grid: true,
        axis: {
          ticks: { format: (value) => (Number.isInteger(value) ? formatNumber(value) : '') },
        },
      },
    },
    focus: 'group-x',
    tooltip: {
      use: tooltip,
      formatGroup(points) {
        const day = points[0]?.datum.day
        if (!day) return ''
        const row = rows.find((entry) => entry.day === day)
        return [
          dateLabel(day, true),
          ...visible.map((item) => {
            const value = row?.[item.key]
            return item.label + ' · ' + valueLabel(typeof value === 'number' ? value : null, item)
          }),
        ].join('\n')
      },
    },
  })
  return (
    <article aria-label={title} className="grid min-w-0 gap-3 ui-panel">
      <div className="flex items-start justify-between gap-2">
        <h3 className={compact ? 'text-sm font-medium' : 'font-semibold'}>{title}</h3>
        <Dialog>
          <DialogTrigger
            render={<Button size="icon-sm" variant="ghost" aria-label={m.chart_options()} />}
          >
            {' '}
            <Settings aria-hidden="true" />
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{m.chart_options()}</DialogTitle>
              <DialogDescription>{title}</DialogDescription>
            </DialogHeader>
            <label className="flex items-center justify-between gap-2">
              {m.chart_contrast()}
              <Switch
                checked={contrast}
                onCheckedChange={(value) => saveChartPreferences(value, labels)}
              />
            </label>
            {canLabel && (
              <label className="flex items-center justify-between gap-2">
                {m.chart_labels()}
                <Switch
                  checked={labels}
                  onCheckedChange={(value) => saveChartPreferences(contrast, value)}
                />
              </label>
            )}
            <p className="text-sm text-muted-foreground">{m.chart_export_note()}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => downloadData(rows, visible)}>
                CSV
              </Button>
              {(['svg', 'png'] as const).map((format) => (
                <Button
                  key={format}
                  disabled={!hasData}
                  variant="outline"
                  onClick={() => {
                    setFailed(false)
                    void downloadImage(graph.current, format).catch(() => setFailed(true))
                  }}
                >
                  {format.toUpperCase()}
                </Button>
              ))}
            </div>
            {failed && <p role="alert">{m.chart_export_error()}</p>}
          </DialogContent>
        </Dialog>
      </div>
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
        <div
          ref={graph}
          data-insight-chart={kind}
          data-contrast={contrast}
          className="min-w-0 w-full scheme-light dark:scheme-dark"
        >
          <Chart
            definition={definition}
            ariaLabel={title}
            height={compact ? 160 : 240}
            className={onSelect ? 'cursor-pointer' : undefined}
            onSelect={
              onSelect
                ? (point) => {
                    if (point) onSelect(point.datum.day)
                  }
                : undefined
            }
          />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{m.insight_no_observations()}</p>
      )}
      {!compact && allRows.length > 1 && (
        <details className="min-w-0">
          <summary className="cursor-pointer text-sm text-muted-foreground">
            {m.chart_zoom()} {zoomed ? rows[0].day + ' – ' + rows[rows.length - 1].day : ''}
          </summary>
          <div
            className="relative my-2 flex h-14 touch-none select-none items-end overflow-hidden rounded border bg-muted"
            aria-hidden="true"
            onPointerDown={(event) => {
              if (event.button !== 0) return
              event.currentTarget.setPointerCapture(event.pointerId)
              anchor.current = indexAt(event)
              selectRange(anchor.current, anchor.current)
            }}
            onPointerMove={(event) => {
              if (anchor.current !== null && event.currentTarget.hasPointerCapture(event.pointerId))
                selectRange(anchor.current, indexAt(event))
            }}
            onLostPointerCapture={() => {
              anchor.current = null
            }}
          >
            {heights.map((h, index) => (
              <span
                className="pointer-events-none flex-1 bg-blue-500/60"
                key={allRows[index].day}
                style={{ height: (h / peak) * 100 + '%' }}
              />
            ))}
            <span
              className="pointer-events-none absolute inset-y-0 border-x-2 border-blue-700 bg-blue-400/15"
              style={{
                left: (100 * lo) / allRows.length + '%',
                right: (100 * (allRows.length - hi - 1)) / allRows.length + '%',
              }}
            />
          </div>
          <div className="flex flex-wrap items-end gap-2 text-xs">
            {[lo, hi].map((value, index) => (
              <label key={index} className="grid gap-1">
                {index ? m.zoom_until() : m.zoom_from()}
                <NativeSelect
                  value={value}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    if (index) selectRange(Math.min(lo, n), n)
                    else selectRange(n, Math.max(n, hi))
                  }}
                >
                  {allRows.map((row, n) => (
                    <option key={row.day} value={n}>
                      {row.day}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            ))}
            <Button
              size="sm"
              variant="outline"
              disabled={!zoomed}
              onClick={() => setWindowDays(undefined)}
            >
              {m.range_reset()}
            </Button>
          </div>
        </details>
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

function downloadData(rows: ReadonlyArray<InsightRow>, series: ReadonlyArray<InsightSeries>) {
  const header = ['UTC', ...series.map((s) => s.label + (s.unit ? ' (' + s.unit + ')' : ''))]
  const csv = [header, ...rows.map((r) => [r.day, ...series.map((s) => r[s.key])])]
    .map((row) =>
      row
        .map((value) => {
          const field = String(value ?? '')
          const prefix = typeof value === 'string' && /^\s*[=+@-]/.test(field) ? "'" : ''
          return '"' + prefix + field.replaceAll('"', '""') + '"'
        })
        .join(','),
    )
    .join('\r\n')
  download('insights.csv', new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
}

// Resolve theme colors and fonts before removing the SVG from its document.
async function downloadImage(root: HTMLElement | null, format: 'svg' | 'png') {
  const svg = root?.querySelector('svg')
  if (!svg) throw new Error('Chart unavailable')
  const copy = svg.cloneNode(true)
  if (!(copy instanceof SVGSVGElement)) throw new Error('Chart unavailable')
  const nodes = copy.querySelectorAll('*')
  svg.querySelectorAll('*').forEach((el, index) => {
    const style = getComputedStyle(el)
    const target = nodes[index]
    if (!(target instanceof SVGElement || target instanceof HTMLElement)) return
    for (const key of [
      'fill',
      'stroke',
      'stroke-width',
      'opacity',
      'color',
      'font-family',
      'font-size',
      'font-weight',
      'text-anchor',
    ]) {
      const value = style.getPropertyValue(key)
      if (value && !value.includes('url(')) target.style.setProperty(key, value)
    }
  })
  const { width, height } = svg.getBoundingClientRect()
  copy.setAttribute('width', String(width))
  copy.setAttribute('height', String(height))
  copy.style.width = width + 'px'
  copy.style.height = height + 'px'
  const background = getComputedStyle(document.body).backgroundColor
  copy.style.backgroundColor = background
  const blob = new Blob([new XMLSerializer().serializeToString(copy)], {
    type: 'image/svg+xml;charset=utf-8',
  })
  if (format === 'svg') return download('insights.svg', blob)
  const url = URL.createObjectURL(blob)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = width * 2
    canvas.height = height * 2
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas unavailable')
    context.fillStyle = background
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve))
    if (!png) throw new Error('PNG unavailable')
    download('insights.png', png)
  } finally {
    URL.revokeObjectURL(url)
  }
}
