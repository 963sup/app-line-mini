import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import { Button } from '../../../shadcn/components/ui/button'

type Result =
  | { state: 'idle' | 'pending' }
  | { state: 'error'; message: string }
  | { state: 'success'; coords: GeolocationCoordinates }

export function GeolocationTool() {
  const [result, setResult] = useState<Result>({ state: 'idle' })

  function locate() {
    if (!window.isSecureContext || !('geolocation' in navigator)) {
      setResult({
        state: 'error',
        message: window.isSecureContext
          ? m.geolocation_unsupported()
          : m.geolocation_https_required(),
      })
      return
    }
    setResult({ state: 'pending' })
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setResult({ state: 'success', coords }),
      (error) => {
        const message =
          error.code === 1
            ? m.geolocation_permission()
            : error.code === 3
              ? m.geolocation_timeout()
              : m.geolocation_unavailable()
        setResult({ state: 'error', message })
      },
      { maximumAge: 0, timeout: 10000 },
    )
  }

  return (
    <>
      <h1>{m.location()}</h1>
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
