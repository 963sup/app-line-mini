import { useState } from 'react'

export function RecognitionTool() {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <>
      <h1 className="text-2xl font-semibold">辨識</h1>
      <p className="text-sm text-muted-foreground">
        送出後，圖片會傳給 OpenAI 分析。請勿上傳敏感資料。
      </p>
      <form
        className="grid gap-3"
        onSubmit={async (event) => {
          event.preventDefault()
          if (busy) return
          const data = new FormData(event.currentTarget)
          const image = data.get('image')
          setText('')
          setError('')
          if (!(image instanceof File) || !image.size || image.size > 3 * 1024 * 1024) {
            setError('請上傳 3 MB 以下的圖片。')
            return
          }
          setBusy(true)
          try {
            const response = await fetch('/api/tools/recognition', { method: 'POST', body: data })
            if (!response.ok) {
              const body = response.headers.get('content-type')?.includes('application/json')
                ? await response.json()
                : undefined
              setError([`HTTP ${response.status}`, body?.error].filter(Boolean).join(' '))
              return
            }
            const result = await response.json()
            setText(result.text)
          } catch (error) {
            setError(String(error))
          } finally {
            setBusy(false)
          }
        }}
      >
        <label className="grid gap-1">
          圖片
          <input
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
            className="rounded border p-2"
          />
        </label>
        <button disabled={busy} className="w-fit rounded bg-primary p-2 text-primary-foreground">
          {busy ? '辨識中…' : '辨識圖片'}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {text && (
        <p role="status" className="whitespace-pre-wrap rounded border p-3">
          {text}
        </p>
      )}
    </>
  )
}
