import { useState } from 'react'
import { Button } from '../../shadcn/components/ui/button'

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
      <h1 className="text-2xl font-semibold">定位</h1>
      <p>按下按鈕後，瀏覽器會要求取得目前位置。座標只顯示於本頁。</p>
      <Button onClick={locate} disabled={result.state === 'pending'}>
        取得目前位置
      </Button>
      <div role="status">
        {result.state === 'pending' && '正在取得位置…'}
        {result.state === 'error' && result.message}
        {result.state === 'success' && (
          <dl className="grid grid-cols-2 gap-2">
            <dt>緯度</dt>
            <dd>{result.coords.latitude.toFixed(6)}°</dd>
            <dt>經度</dt>
            <dd>{result.coords.longitude.toFixed(6)}°</dd>
            <dt>定位精度</dt>
            <dd>約 {Math.ceil(result.coords.accuracy)} 公尺</dd>
          </dl>
        )}
      </div>
    </>
  )
}
