import * as m from '@/app/i18n/generated/messages.js'
import { useState } from 'react'
import { Button } from '../../../../shadcn/components/ui/button'

type Result =
  | { state: 'idle' | 'pending' }
  | { state: 'error'; message: string }
  | { state: 'success'; coords: GeolocationCoordinates }

export function GeolocationTool() {
  const [result, setResult] = useState<Result>({ state: 'idle' })

  function locate() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setResult({
        state: 'error',
        message: window.isSecureContext
          ? '此瀏覽器不支援定位。'
          : '請使用 HTTPS 開啟此頁以取得位置。',
      })
      return
    }
    setResult({ state: 'pending' })
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setResult({ state: 'success', coords }),
      (error) => {
        const message =
          error.code === 1
            ? '無法取得定位權限，請檢查瀏覽器與裝置的權限設定。'
            : error.code === 3
              ? '定位逾時，請再試一次。'
              : '目前無法取得位置，請確認裝置已開啟定位服務。'
        setResult({ state: 'error', message })
      },
      { maximumAge: 0, timeout: 10000 },
    )
  }

  return (
    <>
      <p>{m.location_permission_description()}</p>
      <Button className="w-fit" onClick={locate} disabled={result.state === 'pending'}>
        {m.get_current_location()}
      </Button>
      <div role="status" aria-label={m.location_result()}>
        {result.state === 'pending' && m.getting_location()}
        {result.state === 'error' && result.message}
        {result.state === 'success' && (
          <dl className="grid max-w-sm grid-cols-2 gap-2">
            <dt>{m.latitude()}</dt>
            <dd>{result.coords.latitude.toFixed(6)}°</dd>
            <dt>{m.longitude()}</dt>
            <dd>{result.coords.longitude.toFixed(6)}°</dd>
            <dt>{m.location_accuracy()}</dt>
            <dd>{m.approximate_meters({ count: Math.ceil(result.coords.accuracy) })}</dd>
          </dl>
        )}
      </div>
    </>
  )
}
