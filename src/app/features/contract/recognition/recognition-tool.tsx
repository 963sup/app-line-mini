import * as v from 'valibot'
import {
  isContractDocument,
  type ContractDocument,
} from '../../../../contexts/contract/contracts/client.ts'
import { useState } from 'react'
import { Button } from '../../../../shadcn/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '../../../../shadcn/components/ui/field'
import { Input } from '../../../../shadcn/components/ui/input'

export function RecognitionTool({
  onRecognized,
}: {
  onRecognized: (document: ContractDocument, file: File) => void
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <>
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
          if (!image.name || image.name.length > 255) {
            setError('檔名須為 255 字元以內。')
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
            onRecognized(result, image)
          } catch (error) {
            setError(String(error))
          } finally {
            setBusy(false)
          }
        }}
      >
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="recognition-file">合約文件</FieldLabel>
          <Input
            id="recognition-file"
            name="document"
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            required
            disabled={busy}
            aria-invalid={!!error}
            aria-describedby={
              error ? 'recognition-file-help recognition-file-error' : 'recognition-file-help'
            }
            onChange={() => setError('')}
          />
          <FieldDescription id="recognition-file-help">
            PDF、JPEG、PNG 或 WebP，最多 3 MB。
          </FieldDescription>
          {error && <FieldError id="recognition-file-error">{error}</FieldError>}
        </Field>
        <Button type="submit" disabled={busy} className="w-fit">
          {busy ? '辨識中…' : '辨識文件'}
        </Button>
      </form>
    </>
  )
}

const requiredItemText = v.pipe(
  v.string(),
  v.check((text) => text.trim().length > 0, '請填寫此欄位。'),
  v.maxLength(512, '請輸入 512 字元以內的內容。'),
)
// The recognition schema permits an empty condition while retaining the existing text limit.
const optionalItemText = v.pipe(v.string(), v.maxLength(512, '請輸入 512 字元以內的內容。'))

/** Validate editable extracted fields before the source operation is submitted. */
export const recognitionItemSchemas: Record<
  keyof ContractDocument['items'][number],
  v.GenericSchema<string>
> = {
  quantity: v.pipe(
    requiredItemText,
    v.trim(),
    v.regex(/^\d{1,12}(?:\.\d{1,6})?$/, '請輸入正數，最多 12 位整數及 6 位小數。'),
    v.regex(/[1-9]/, '請輸入正數，最多 12 位整數及 6 位小數。'),
  ),
  priceMinor: v.pipe(requiredItemText, v.regex(/^\d{1,15}$/, '請輸入最多 15 位數的非負整數。')),
  currency: v.pipe(requiredItemText, v.trim(), v.regex(/^[A-Z]{3}$/i, '請輸入三碼貨幣代碼。')),
  name: requiredItemText,
  unit: requiredItemText,
  delivery: optionalItemText,
  acceptance: optionalItemText,
}
