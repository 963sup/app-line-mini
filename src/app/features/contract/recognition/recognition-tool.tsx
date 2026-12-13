import * as m from '@/app/i18n/generated/messages.js'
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
      <p className="text-sm text-muted-foreground">{m.contract_extraction_notice()}</p>
      <form
        className="grid gap-3"
        onSubmit={async (event) => {
          event.preventDefault()
          if (busy) return
          const data = new FormData(event.currentTarget)
          const image = data.get('document')
          setError('')
          if (!(image instanceof File) || !image.size || image.size > 3 * 1024 * 1024) {
            setError(m.validation_document_size())
            return
          }
          if (!image.name || image.name.length > 255) {
            setError(m.validation_filename_length())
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
            if (!isContractDocument(result)) throw new Error(m.validation_contract_fields())
            onRecognized(result, image)
          } catch (error) {
            setError(String(error))
          } finally {
            setBusy(false)
          }
        }}
      >
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="recognition-file">{m.contract_document()}</FieldLabel>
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
            {m.document_upload_limit()}
          </FieldDescription>
          {error && <FieldError id="recognition-file-error">{error}</FieldError>}
        </Field>
        <Button type="submit" disabled={busy} className="w-fit">
          {busy ? m.recognizing() : m.recognize_document()}
        </Button>
      </form>
    </>
  )
}

const requiredItemText = v.pipe(
  v.string(),
  v.check(
    (text) => text.trim().length > 0,
    () => m.validation_required(),
  ),
  v.maxLength(512, () => m.validation_max_512()),
)
// The recognition schema permits an empty condition while retaining the existing text limit.
const optionalItemText = v.pipe(
  v.string(),
  v.maxLength(512, () => m.validation_max_512()),
)

/** Validate editable extracted fields before the source operation is submitted. */
export const recognitionItemSchemas: Record<
  keyof ContractDocument['items'][number],
  v.GenericSchema<string>
> = {
  quantity: v.pipe(
    requiredItemText,
    v.trim(),
    v.regex(/^\d{1,12}(?:\.\d{1,6})?$/, () => m.validation_positive_decimal()),
    v.regex(/[1-9]/, () => m.validation_positive_decimal()),
  ),
  priceMinor: v.pipe(
    requiredItemText,
    v.regex(/^\d{1,15}$/, () => m.validation_nonnegative_integer()),
  ),
  currency: v.pipe(
    requiredItemText,
    v.trim(),
    v.regex(/^[A-Z]{3}$/i, () => m.validation_currency_code()),
  ),
  name: requiredItemText,
  unit: requiredItemText,
  delivery: optionalItemText,
  acceptance: optionalItemText,
}
