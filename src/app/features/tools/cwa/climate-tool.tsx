import * as m from '@/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Button } from '@/shadcn/components/ui/button'
import { useState } from 'react'

const counties =
  '臺北市 新北市 基隆市 桃園市 新竹市 新竹縣 苗栗縣 臺中市 彰化縣 南投縣 雲林縣 嘉義市 嘉義縣 臺南市 高雄市 屏東縣 宜蘭縣 花蓮縣 臺東縣 澎湖縣 金門縣 連江縣'.split(
    ' ',
  )
type Period = {
  start: string
  end: string
  weather: string
  rain: string
  min: string
  max: string
}

/** Uses the common form and result-panel presentation for forecast queries. */
export function ClimateTool() {
  const [data, setData] = useState<{ county: string; periods: Period[] }>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={async (event) => {
          event.preventDefault()
          if (busy) return
          const county = String(new FormData(event.currentTarget).get('county'))
          setBusy(true)
          setError('')
          setData(undefined)
          try {
            const response = await fetch('/api/tools/climate?' + new URLSearchParams({ county }))
            if (!response.ok) {
              const body = response.headers.get('content-type')?.includes('application/json')
                ? await response.json()
                : undefined
              setError([`HTTP ${response.status}`, body?.error].filter(Boolean).join(' '))
              return
            }
            const result = await response.json()
            setData({ county, periods: result.periods })
          } catch (error) {
            setError(String(error))
          } finally {
            setBusy(false)
          }
        }}
      >
        <label className="grid gap-1">
          {m.county_city()}
          <NativeSelect name="county" defaultValue="臺北市">
            {counties.map((county) => (
              <NativeSelectOption key={county}>{county}</NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <Button type="submit" disabled={busy}>
          {busy ? m.querying() : m.query_forecast()}
        </Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {data && (
        <div
          role="region"
          aria-label={m.weather_forecast_named({ county: data.county })}
          className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-3"
        >
          <h2 className="col-span-full font-semibold">
            {m.cwa_forecast_named({ county: data.county })}
          </h2>
          {data.periods.map((period) => (
            <article key={period.start} className="ui-panel">
              <p className="text-sm">
                {period.start} ～ {period.end}
              </p>
              <p>
                {period.weather} ·{' '}
                {m.forecast_range({ min: period.min, max: period.max, rain: period.rain })}
              </p>
            </article>
          ))}
        </div>
      )}
    </>
  )
}
