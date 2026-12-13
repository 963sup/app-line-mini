import * as m from '@/app/i18n/generated/messages.js'
import { Input } from '@/shadcn/components/ui/input'
import { Button } from '@/shadcn/components/ui/button'
import { useState } from 'react'
import {
  coordinates,
  distanceInKm,
} from '../../../../infrastructure/integrations/google-maps/coordinates'

/** Uses common form controls while retaining the map-specific layout. */
export function DistanceTool() {
  const [result, setResult] = useState<{ km: number; map: string }>()
  const [error, setError] = useState('')
  const [mapError, setMapError] = useState(false)

  return (
    <>
      <p className="text-sm text-muted-foreground">{m.distance_coordinates_instruction()}</p>
      <form
        className="grid max-w-xl gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          const a = coordinates(String(data.get('a')))
          const b = coordinates(String(data.get('b')))
          setError('')
          setMapError(false)
          if (!a || !b) {
            setResult(undefined)
            setError(m.validation_coordinates())
            return
          }
          setResult({
            km: distanceInKm(a, b),
            map: '/api/tools/distance?' + new URLSearchParams({ a: a.join(','), b: b.join(',') }),
          })
        }}
      >
        <label className="grid gap-1">
          {m.start_point()}
          <Input name="a" required maxLength={96} placeholder="25.033, 121.5654" />
        </label>
        <label className="grid gap-1">
          {m.end_point()}
          <Input name="b" required maxLength={96} placeholder="25.0478, 121.517" />
        </label>
        <Button type="submit" className="w-fit">
          {m.calculate_distance()}
        </Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <p role="status">
            {m.straight_line_distance()} {result.km.toFixed(2)} {m.kilometers()}
          </p>
          {mapError ? (
            <p role="alert">{m.maps_unavailable()}</p>
          ) : (
            <img
              key={result.map}
              src={result.map}
              alt={m.maps_distance_line()}
              className="h-auto w-full max-w-3xl rounded-lg border"
              onError={() => setMapError(true)}
            />
          )}
        </>
      )}
    </>
  )
}
