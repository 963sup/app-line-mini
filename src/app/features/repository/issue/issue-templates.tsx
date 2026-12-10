import * as v from 'valibot'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { useLiveQuery } from '@tanstack/react-db'
import { useMutation } from '@tanstack/react-query'
import { collection, doc, setDoc } from 'firebase/firestore'
import { firebaseFirestore } from '../../../../infrastructure/integrations/firebase/client/firestore/firestore.browser'
import { firestoreCollection } from '../../../../infrastructure/integrations/firebase/client/firestore/collection.browser'
import { failureText } from '@/app/feedback/failure-text'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../../../../shadcn/components/ui/accordion'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from '../../../../shadcn/components/ui/field'
import { NativeSelect, NativeSelectOption } from '../../../../shadcn/components/ui/native-select'
import { Textarea } from '../../../../shadcn/components/ui/textarea'
import { run as recognizeIssueTemplate } from '../../../../routes/functions/repository/issue/recognize-issue-template.functions'

type IssueTemplate = { id: string; name: string; titles: string[] }

function library(subject: string) {
  return collection(firebaseFirestore(), 'users', subject, 'issueTemplates')
}

function useIssueTemplates(subject: string) {
  const rows = useMemo(
    () =>
      firestoreCollection<IssueTemplate>(library(subject), (document) => ({
        id: document.id,
        name: document.get('name'),
        titles: document.get('titles').split('\n'),
      })),
    [subject],
  )
  const query = useLiveQuery(rows)
  return { ...query, error: rows.getFailure() }
}

const maxNameLength = 120
const maxTitles = 50
const maxTitleLength = 512

function templateTitles(text: string) {
  return text
    .split('\n')
    .map((line, index) => ({ title: line.trim(), lineNumber: index + 1 }))
    .filter(({ title }) => title.length > 0)
}

const templateName = v.pipe(
  v.string(),
  v.trim(),
  v.nonEmpty('請輸入模板名稱。'),
  v.maxLength(maxNameLength, '模板名稱最多 120 字元。'),
)
const templateText = v.pipe(
  v.string(),
  v.transform(templateTitles),
  v.minLength(1, '請輸入至少一道工序。'),
  v.maxLength(maxTitles, '每個模板最多 50 道工序。'),
  v.rawCheck(({ dataset, addIssue }) => {
    if (!dataset.typed) return
    const invalid = dataset.value.find(({ title }) => title.length > maxTitleLength)
    if (invalid) addIssue({ message: `第 ${invalid.lineNumber} 行超過 512 字元。` })
  }),
)

export function IssueTemplateLibrary({ subject }: { subject: string }) {
  const query = useIssueTemplates(subject)
  const fieldId = useId()
  const newTemplateButton = useRef<HTMLButtonElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const titlesInput = useRef<HTMLTextAreaElement>(null)
  const [id, setId] = useState(() => crypto.randomUUID())
  const [editing, setEditing] = useState(false)
  const [showRecognition, setShowRecognition] = useState(false)
  const [savedIds, setSavedIds] = useState<string[]>([])
  const [recognitionMessage, setRecognitionMessage] = useState('')
  const recognition = useMutation({
    mutationFn: async (data: FormData) => {
      data.set('expectedSubject', subject)
      const result = await recognizeIssueTemplate({ data })
      if (result.status === 'no-procedures') throw new Error('文件中未辨識到工序。')
      if (result.status !== 'ok') throw result
      return result.template
    },
  })
  const save = useMutation({
    mutationFn: async (template: { name: string; titles: string }) => {
      await setDoc(doc(library(subject), id), template)
    },
  })
  const form = useForm({
    defaultValues: { name: '', text: '' },
    onSubmit: async ({ value, formApi }) => {
      try {
        await save.mutateAsync({
          name: value.name.trim(),
          titles: templateTitles(value.text)
            .map(({ title }) => title)
            .join('\n'),
        })
      } catch {
        // The mutation exposes the original write error to the form.
        return
      }
      setSavedIds((saved) => [id, ...saved])
      setId(crypto.randomUUID())
      formApi.reset()
      setRecognitionMessage('')
      recognition.reset()
      setShowRecognition(false)
      setEditing(false)
      newTemplateButton.current?.focus()
    },
  })
  useEffect(() => {
    if (editing) nameInput.current?.focus()
  }, [editing])
  useEffect(() => {
    if (recognitionMessage && !recognition.isPending) titlesInput.current?.focus()
  }, [recognitionMessage, recognition.isPending])

  const templatesById = new Map(query.data.map((template) => [template.id, template]))
  const templates = [
    ...savedIds.flatMap((savedId) => {
      const template = templatesById.get(savedId)
      templatesById.delete(savedId)
      return template ? [template] : []
    }),
    ...templatesById.values(),
  ]
  return (
    <div className="@container">
      <div
        className={
          editing
            ? 'grid min-w-0 gap-5 @min-[48rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]'
            : 'grid min-w-0 gap-5'
        }
      >
        <header className="col-span-full flex flex-wrap items-center justify-between gap-3">
          <h1>工序模板</h1>
          <Button
            ref={newTemplateButton}
            aria-expanded={editing}
            aria-controls={`${fieldId}-editor`}
            variant={editing ? 'outline' : 'default'}
            className="min-h-11"
            disabled={recognition.isPending || save.isPending}
            onClick={() => {
              if (!editing) save.reset()
              setEditing(!editing)
            }}
          >
            {editing ? '收合編輯器' : '新增模板'}
          </Button>
        </header>
        {save.isSuccess && !editing && (
          <p className="col-span-full" role="status">
            模板已儲存。
          </p>
        )}
        <div
          id={`${fieldId}-editor`}
          hidden={!editing}
          className="min-w-0 @min-[48rem]:col-start-2 @min-[48rem]:row-start-2"
        >
          <div className="grid gap-5 border-y py-4">
            <div>
              <Button
                variant="outline"
                className="min-h-11"
                aria-expanded={showRecognition}
                aria-controls={`${fieldId}-recognition`}
                onClick={() => setShowRecognition(!showRecognition)}
                disabled={recognition.isPending || save.isPending}
              >
                從文件辨識
              </Button>
              <div id={`${fieldId}-recognition`} hidden={!showRecognition} className="pt-3">
                <form.Subscribe selector={(state) => state.isSubmitting}>
                  {(isSubmitting) => (
                    <form
                      key={id}
                      className="grid gap-3"
                      onSubmit={(event) => {
                        event.preventDefault()
                        if (form.state.isSubmitting || recognition.isPending) return
                        setRecognitionMessage('')
                        recognition.mutate(new FormData(event.currentTarget), {
                          onSuccess: ({ name, titles }) => {
                            if (name) form.setFieldValue('name', name)
                            form.setFieldValue('text', titles.join('\n'))
                            save.reset()
                            setRecognitionMessage(`已帶入 ${titles.length} 道工序，請核對後儲存。`)
                          },
                        })
                      }}
                    >
                      <FieldSet disabled={isSubmitting || recognition.isPending}>
                        <Field data-invalid={recognition.isError}>
                          <FieldLabel htmlFor={`${fieldId}-document`}>工序文件</FieldLabel>
                          <Input
                            id={`${fieldId}-document`}
                            name="document"
                            type="file"
                            accept="application/pdf,image/jpeg,image/png,image/webp"
                            aria-invalid={recognition.isError}
                            aria-describedby={
                              recognition.isError
                                ? `${fieldId}-document-help ${fieldId}-document-error`
                                : `${fieldId}-document-help`
                            }
                            onChange={() => {
                              recognition.reset()
                              setRecognitionMessage('')
                            }}
                            required
                          />
                          <FieldDescription id={`${fieldId}-document-help`}>
                            PDF、JPEG、PNG 或 WebP，最多 3 MB。辨識時會將文件傳給
                            OpenAI，結果會帶入下方表單。
                          </FieldDescription>
                          {recognition.isError && (
                            <FieldError id={`${fieldId}-document-error`}>
                              {failureText(recognition.error)}
                            </FieldError>
                          )}
                        </Field>
                        <Button type="submit" className="w-fit">
                          {recognition.isPending ? '辨識中…' : '辨識工序'}
                        </Button>
                      </FieldSet>
                    </form>
                  )}
                </form.Subscribe>
              </div>
            </div>
            {recognitionMessage && <p role="status">{recognitionMessage}</p>}
            <form
              className="grid gap-3"
              noValidate
              onSubmit={(event) => {
                event.preventDefault()
                if (!form.state.isSubmitting && !recognition.isPending) void form.handleSubmit()
              }}
            >
              <form.Subscribe selector={(state) => state.isSubmitting}>
                {(isSubmitting) => (
                  <FieldSet disabled={isSubmitting || recognition.isPending}>
                    <FieldGroup>
                      <form.Field
                        name="name"
                        validators={{
                          onSubmit: templateName,
                        }}
                      >
                        {(field) => {
                          const error = field.state.meta.errors[0]
                          return (
                            <Field data-invalid={!!error}>
                              <FieldLabel htmlFor={`${fieldId}-name`}>模板名稱</FieldLabel>
                              <Input
                                ref={nameInput}
                                id={`${fieldId}-name`}
                                name={field.name}
                                required
                                value={field.state.value}
                                onChange={(event) => field.handleChange(event.target.value)}
                                onBlur={field.handleBlur}
                                aria-invalid={!!error}
                                aria-describedby={error ? `${fieldId}-name-error` : undefined}
                              />
                              {error && (
                                <FieldError id={`${fieldId}-name-error`}>
                                  {error.message}
                                </FieldError>
                              )}
                            </Field>
                          )
                        }}
                      </form.Field>
                      <form.Field
                        name="text"
                        validators={{
                          onSubmit: templateText,
                        }}
                      >
                        {(field) => {
                          const error = field.state.meta.errors[0]
                          return (
                            <Field data-invalid={!!error}>
                              <FieldLabel htmlFor={`${fieldId}-titles`}>工序名稱</FieldLabel>
                              <Textarea
                                ref={titlesInput}
                                id={`${fieldId}-titles`}
                                name={field.name}
                                required
                                rows={5}
                                value={field.state.value}
                                onChange={(event) => field.handleChange(event.target.value)}
                                onBlur={field.handleBlur}
                                aria-invalid={!!error}
                                aria-describedby={
                                  error
                                    ? `${fieldId}-titles-help ${fieldId}-titles-error`
                                    : `${fieldId}-titles-help`
                                }
                              />
                              <FieldDescription id={`${fieldId}-titles-help`}>
                                每行一道，依執行順序排列。已輸入{' '}
                                {templateTitles(field.state.value).length} / {maxTitles} 道工序。
                              </FieldDescription>
                              {error && (
                                <FieldError id={`${fieldId}-titles-error`}>
                                  {error.message}
                                </FieldError>
                              )}
                            </Field>
                          )
                        }}
                      </form.Field>
                      <Button type="submit" className="min-h-11 w-fit" disabled={isSubmitting}>
                        {isSubmitting ? '儲存中…' : '儲存模板'}
                      </Button>
                    </FieldGroup>
                  </FieldSet>
                )}
              </form.Subscribe>
              {save.isError && <FieldError>{failureText(save.error)}</FieldError>}
            </form>
          </div>
        </div>
        <div
          className={
            editing ? 'min-w-0 @min-[48rem]:col-start-1 @min-[48rem]:row-start-2' : 'min-w-0'
          }
        >
          {query.status === 'error' ? (
            <FieldError>{failureText(query.error)}</FieldError>
          ) : query.status !== 'ready' ? (
            <p role="status">載入模板…</p>
          ) : !templates.length ? (
            <p className="text-sm text-muted-foreground">尚未儲存工序模板。</p>
          ) : (
            <Accordion className="border-y">
              {templates.map((template) => (
                <AccordionItem key={template.id} value={template.id}>
                  <AccordionTrigger className="min-h-12 items-center gap-3 px-2 hover:no-underline">
                    <span className="min-w-0 flex-1 break-words">{template.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {template.titles.length} 道工序
                    </span>
                  </AccordionTrigger>
                  <AccordionContent>
                    <ol className="list-decimal space-y-1 py-1 pr-2 pl-8">
                      {template.titles.map((title, i) => (
                        <li key={i} className="break-words">
                          {title}
                        </li>
                      ))}
                    </ol>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          )}
        </div>
      </div>
    </div>
  )
}

export function IssueTemplatePicker({
  subject,
  apply,
}: {
  subject: string
  apply: (template: IssueTemplate) => Promise<void>
}) {
  const query = useIssueTemplates(subject)
  const pickerId = useId()
  const [id, select] = useState('')
  const template = query.data.find((row) => row.id === id)
  const run = useMutation({ mutationFn: async (selected: IssueTemplate) => apply(selected) })
  if (query.status === 'error') return <p role="alert">{failureText(query.error)}</p>
  if (query.status !== 'ready') return <p role="status">載入模板…</p>
  if (!query.data.length) return <p>請先在「工具 → 模板」儲存工序模板。</p>
  return (
    <FieldSet disabled={run.isPending}>
      <Field>
        <FieldLabel htmlFor={pickerId}>工序模板</FieldLabel>
        <NativeSelect
          id={pickerId}
          value={id}
          onChange={(e) => {
            select(e.target.value)
            run.reset()
          }}
        >
          <NativeSelectOption value="">選擇工序模板</NativeSelectOption>
          {query.data.map((row) => (
            <NativeSelectOption key={row.id} value={row.id}>
              {row.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
      {template && (
        <ol className="list-decimal pl-6">
          {template.titles.map((title, i) => (
            <li key={i}>{title}</li>
          ))}
        </ol>
      )}
      <Button
        type="button"
        className="w-fit"
        disabled={!template || run.isPending || run.isSuccess}
        onClick={() => template && run.mutate(template)}
      >
        插入工序
      </Button>
      {run.isError && <FieldError>{failureText(run.error)}</FieldError>}
      {run.isSuccess && <p role="status">已將工序加入此合約項。</p>}
    </FieldSet>
  )
}
