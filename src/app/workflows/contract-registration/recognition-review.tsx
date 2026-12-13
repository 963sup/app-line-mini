import * as m from '@/app/i18n/generated/messages.js'
import * as v from 'valibot'
import { useForm } from '@tanstack/react-form'
import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { WritableRepositoryPicker, useWritableRepositories } from '@/app/features/repository'
import { fileScope, writeFile } from '@/app/features/content/file'
import {
  contractKeys,
  itemFields,
  recognitionItemSchemas,
  RecognitionTool,
  registrationFields,
  writeContract,
} from '@/app/features/contract'
import type { ContractDocument } from '@/contexts/contract/contracts/client'
import { failureText } from '@/app/feedback/failure-text'
import { Button } from '@/shadcn/components/ui/button'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/shadcn/components/ui/field'
import { Input } from '@/shadcn/components/ui/input'
import { Textarea } from '@/shadcn/components/ui/textarea'

type Draft = { document: ContractDocument; file: File }

type FileReceipt = {
  requestId: string
  evidence?: { fileId: string; revisionId: string }
}

const recognitionItems = v.pipe(
  v.array(v.unknown()),
  v.minLength(1, () => m.validation_contract_item_required()),
)

const emptyItem = {
  name: '',
  quantity: '',
  unit: '',
  priceMinor: '',
  currency: '',
  delivery: '',
  acceptance: '',
}

export function RecognitionReview({ subject, ownerId }: { subject: string; ownerId: string }) {
  const [draft, setDraft] = useState<Draft>()
  const [saved, setSaved] = useState(false)
  return (
    <div className="grid min-w-0 gap-5">
      <h1>{m.recognize_contract_document()}</h1>
      {saved && <p role="status">{m.contract_registered_source_linked()}</p>}
      {draft ? (
        <Registration
          draft={draft}
          subject={subject}
          ownerId={ownerId}
          onCancel={() => setDraft(undefined)}
          onSaved={() => {
            setDraft(undefined)
            setSaved(true)
          }}
        />
      ) : (
        <div className="grid max-w-xl gap-4">
          <RecognitionTool
            onRecognized={(document, file) => {
              setSaved(false)
              setDraft({ document, file })
            }}
          />
        </div>
      )}
    </div>
  )
}

function Registration({
  draft,
  subject,
  ownerId,
  onCancel,
  onSaved,
}: {
  draft: Draft
  subject: string
  ownerId: string
  onCancel: () => void
  onSaved: () => void
}) {
  const directory = useWritableRepositories(subject, ownerId)
  const targets = directory.repositories
  const cache = useQueryClient()
  const fileReceipts = useRef(new Map<string, FileReceipt>())
  const registrations = useRef(new Map<string, string>())
  const [failure, setFailure] = useState<{ message: string; evidenceSaved: boolean }>()
  const form = useForm({
    defaultValues: { ...draft.document, repositoryId: '' },
    onSubmit: async ({ value: { repositoryId, ...document } }) => {
      setFailure(undefined)
      let receipt = fileReceipts.current.get(repositoryId)
      if (!receipt) {
        receipt = { requestId: crypto.randomUUID() }
        fileReceipts.current.set(repositoryId, receipt)
      }
      try {
        if (!receipt.evidence) {
          const data = new FormData()
          data.set('action', 'create')
          data.set('repositoryId', repositoryId)
          data.set('requestId', receipt.requestId)
          data.set('title', draft.file.name)
          data.set('file', draft.file)
          const result = await writeFile({ data })
          if (result.status !== 'ok') throw result
          receipt.evidence = { fileId: result.fileId, revisionId: result.revisionId }
          void cache.invalidateQueries({ queryKey: fileScope({ subject, repositoryId }) })
        }
        const input = { ...document, repositoryId, ...receipt.evidence }
        const fingerprint = JSON.stringify(input)
        let requestId = registrations.current.get(fingerprint)
        if (!requestId) {
          requestId = crypto.randomUUID()
          registrations.current.set(fingerprint, requestId)
        }
        const result = await writeContract({ data: { ...input, requestId } })
        if (result.status !== 'ok') throw result
      } catch (error) {
        setFailure({ message: failureText(error), evidenceSaved: !!receipt.evidence })
        return
      }
      void cache.invalidateQueries({ queryKey: contractKeys.scope(subject, repositoryId) })
      onSaved()
    },
  })

  return (
    <form
      className="grid max-w-4xl gap-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (!form.state.isSubmitting) void form.handleSubmit()
      }}
    >
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(isSubmitting) => (
          <FieldSet disabled={isSubmitting}>
            <FieldLegend>{m.verify_register_contract()}</FieldLegend>
            <FieldGroup>
              {registrationFields.map(([name, label]) => (
                <form.Field
                  key={name}
                  name={name}
                  validators={{
                    onSubmit: ({ value, fieldApi }) => {
                      const result = v.safeParse(
                        v.pipe(
                          v.string(),
                          v.check(
                            (text) => text.trim().length > 0,
                            () => m.validation_required_named({ label: label() }),
                          ),
                          v.maxLength(512, () => m.validation_max_512()),
                          v.check(
                            (text) =>
                              name !== 'partyB' ||
                              text.trim() !== fieldApi.form.getFieldValue('partyA').trim(),
                            () => m.validation_distinct_parties(),
                          ),
                        ),
                        value,
                      )
                      if (!result.success) return result.issues[0].message
                    },
                  }}
                >
                  {(field) => {
                    const error = field.state.meta.errors[0]
                    return (
                      <ReviewTextField
                        id={field.name}
                        label={label()}
                        value={field.state.value}
                        onChange={field.handleChange}
                        onBlur={field.handleBlur}
                        error={error}
                        multiline={name === 'terms'}
                      />
                    )
                  }}
                </form.Field>
              ))}
              <form.Field
                name="items"
                mode="array"
                validators={{
                  onSubmit: ({ value }) => {
                    const result = v.safeParse(recognitionItems, value)
                    return result.success ? undefined : result.issues[0].message
                  },
                }}
              >
                {(items) => (
                  <FieldSet>
                    <FieldLegend>{m.contract_item()}</FieldLegend>
                    {items.state.value.map((_, index) => (
                      <FieldSet key={index}>
                        <FieldLegend variant="label">
                          {m.contract_item()} {index + 1}
                        </FieldLegend>
                        {itemFields.map(([name, label, required]) => (
                          <form.Field
                            key={name}
                            name={`items[${index}].${name}`}
                            validators={{
                              onSubmit: recognitionItemSchemas[name],
                            }}
                          >
                            {(field) => {
                              const error = field.state.meta.errors[0]
                              return (
                                <ReviewTextField
                                  id={field.name}
                                  label={label()}
                                  value={field.state.value}
                                  onChange={field.handleChange}
                                  onBlur={field.handleBlur}
                                  error={error?.message}
                                  required={required}
                                />
                              )
                            }}
                          </form.Field>
                        ))}
                        <Button
                          type="button"
                          variant="outline"
                          className="w-fit"
                          onClick={() => void items.removeValue(index)}
                        >
                          {m.remove_contract_items()} {index + 1}
                        </Button>
                      </FieldSet>
                    ))}
                    {items.state.meta.errors[0] && (
                      <FieldError>{items.state.meta.errors[0]}</FieldError>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      className="w-fit"
                      onClick={() => void items.pushValue({ ...emptyItem })}
                    >
                      {m.add_contract_item()}
                    </Button>
                  </FieldSet>
                )}
              </form.Field>
              <form.Field
                name="repositoryId"
                validators={{
                  onSubmit: v.pipe(
                    v.string(),
                    v.check(
                      (id) => targets.some((repo) => repo.id === id),
                      m.validation_target_repository(),
                    ),
                  ),
                }}
              >
                {(field) => (
                  <WritableRepositoryPicker
                    directory={directory}
                    id={field.name}
                    value={field.state.value}
                    onChange={field.handleChange}
                    onBlur={field.handleBlur}
                    validationError={field.state.meta.errors[0]?.message}
                  />
                )}
              </form.Field>
              {failure && (
                <FieldError>
                  {failure.evidenceSaved
                    ? m.source_saved_contract_failed()
                    : m.source_file_save_failed()}{' '}
                  {failure.message}
                </FieldError>
              )}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={isSubmitting || !targets.length}>
                  {isSubmitting ? m.registering() : m.register_contract()}
                </Button>
                <Button type="button" variant="outline" onClick={onCancel}>
                  {m.upload_again()}
                </Button>
              </div>
            </FieldGroup>
          </FieldSet>
        )}
      </form.Subscribe>
    </form>
  )
}

/** Render reviewed text without requiring facts absent from the original document. */
function ReviewTextField({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  multiline = false,
  required = true,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  onBlur: () => void
  error?: string
  multiline?: boolean
  required?: boolean
}) {
  const Control = multiline ? Textarea : Input
  const errorId = id + '-error'
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Control
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        required={required}
        placeholder={required ? undefined : m.optional_if_unrecorded()}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
      />
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Field>
  )
}
