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

export function ClimateTool() {
  const [data, setData] = useState<{ county: string; periods: Period[] }>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <>
      <h1 className="text-2xl font-semibold">氣象</h1>
      <form
        className="flex items-end gap-3"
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
          縣市
          <select name="county" className="rounded border p-2" defaultValue="臺北市">
            {counties.map((county) => (
              <option key={county}>{county}</option>
            ))}
          </select>
        </label>
        <button disabled={busy} className="rounded bg-primary p-2 text-primary-foreground">
          {busy ? '查詢中…' : '查詢預報'}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {data && (
        <section aria-label={data.county + '預報'} className="grid gap-2">
          <h2 className="font-semibold">{data.county} · 中央氣象署</h2>
          {data.periods.map((period) => (
            <article key={period.start} className="rounded border p-3">
              <p className="text-sm">
                {period.start} ～ {period.end}
              </p>
              <p>
                {period.weather} · {period.min}–{period.max} °C · 降雨機率 {period.rain}%
              </p>
            </article>
          ))}
        </section>
      )}
    </>
  )
}
