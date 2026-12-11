import { Input } from '@/shadcn/components/ui/input'
import { Button } from '@/shadcn/components/ui/button'
import { useState } from 'react'
import {
  coordinates,
  distanceInKm,
} from '../../../../infrastructure/integrations/google-maps/coordinates'

export function DistanceTool() {
  const [result, setResult] = useState<{ km: number; map: string }>()
  const [error, setError] = useState('')
  const [mapError, setMapError] = useState(false)

  return (
    <>
      <p className="text-sm text-muted-foreground">輸入兩點的緯度、經度，計算地表直線距離。</p>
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
            setError('請輸入有效座標，格式為「緯度, 經度」。')
            return
          }
          setResult({
            km: distanceInKm(a, b),
            map: '/api/tools/distance?' + new URLSearchParams({ a: a.join(','), b: b.join(',') }),
          })
        }}
      >
        <label className="grid gap-1">
          起點
          <Input
            name="a"
            required
            maxLength={96}
            placeholder="25.033, 121.5654"
            className="rounded border p-2"
          />
        </label>
        <label className="grid gap-1">
          終點
          <Input
            name="b"
            required
            maxLength={96}
            placeholder="25.0478, 121.517"
            className="rounded border p-2"
          />
        </label>
        <Button type="submit" className="w-fit rounded bg-primary p-2 text-primary-foreground">
          計算距離
        </Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <p role="status">直線距離 {result.km.toFixed(2)} 公里</p>
          {mapError ? (
            <p role="alert">Google 地圖暫時無法載入。</p>
          ) : (
            <img
              key={result.map}
              src={result.map}
              alt="Google 地圖上的 A、B 兩點與測距連線"
              className="h-auto w-full max-w-3xl rounded border"
              onError={() => setMapError(true)}
            />
          )}
        </>
      )}
    </>
  )
}
