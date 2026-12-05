import { isContractDocument, type ContractDocument } from './contract-document'
import { useState } from 'react'

export function RecognitionTool({ onRecognized }: { onRecognized: (document: ContractDocument) => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <>
      <h3>辨識合約文件</h3>
      <p className="text-sm text-muted-foreground">
        送出後，文件會傳給 OpenAI 擷取欄位。請確認有權上傳，並在登錄前核對結果。
      </p>
      <form
        className="grid gap-3"
        onSubmit={async (event) => {
          event.preventDefault()
          if (busy) return
          const data = new FormData(event.currentTarget)
          const image = data.get('document')
          setError('')
          if (!(image instanceof File) || !image.size || image.size > 3 * 1024 * 1024) {
            setError('請上傳 3 MB 以下的文件。')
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
            if (!isContractDocument(result)) throw new Error('合約欄位格式錯誤')
            onRecognized(result)
          } catch (error) {
            setError(String(error))
          } finally {
            setBusy(false)
          }
        }}
      >
        <label className="grid gap-1">
          合約文件
          <input
            name="document"
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            required
            className="rounded border p-2"
          />
        </label>
        <button disabled={busy} className="w-fit rounded bg-primary p-2 text-primary-foreground">
          {busy ? '辨識中…' : '辨識文件'}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
