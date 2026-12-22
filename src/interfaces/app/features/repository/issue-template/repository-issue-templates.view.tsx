import { useQueryClient } from '@tanstack/react-query'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { useRepository } from '../repository-use-repository.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import * as v from 'valibot'
import { useEffect, useId, useRef, useState } from 'react'
import { useForm } from '@tanstack/react-form'
import { savePersonalIssueTemplate } from '../../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-issue-templates.browser.ts'
import { useIssueTemplates } from './repository-template-source.model'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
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
import { Textarea } from '../../../../shadcn/components/ui/textarea'
import { run as recognizeIssueTemplate } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/issue/recognize-issue-template.functions'

import {
  issueTemplateLimits,
  templateDocumentTypes,
} from '../../../../../contexts/collaboration/contracts/repository-issue-template-input.schema.ts'

const { maxNameLength, maxTitles, maxTitleLength } = issueTemplateLimits

function templateTitles(text: string) {
  return text
    .split('\n')
    .map((line, index) => ({ title: line.trim(), lineNumber: index + 1 }))
    .filter(({ title }) => title.length > 0)
}

const templateName = v.pipe(
  v.string(),
  v.trim(),
  v.nonEmpty(() => m.validation_template_name()),
  v.maxLength(maxNameLength, () => m.validation_template_name_length()),
)
const templateText = v.pipe(
  v.string(),
  v.transform(templateTitles),
  v.minLength(1, () => m.validation_procedure_required()),
  v.maxLength(maxTitles, () => m.validation_procedure_limit()),
  v.rawCheck(({ dataset, addIssue }) => {
    if (!dataset.typed) return
    const invalid = dataset.value.find(({ title }) => title.length > maxTitleLength)
    if (invalid)
      addIssue({ message: m.validation_procedure_line_length({ line: invalid.lineNumber }) })
  }),
)

export function IssueTemplateLibrary({ subject }: { subject: string }) {
  const client = useQueryClient()
  const query = useIssueTemplates(subject)
  const fieldId = useId()
  const newTemplateButton = useRef<HTMLButtonElement>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const titlesInput = useRef<HTMLTextAreaElement>(null)
  const [id, setId] = useState(() => crypto.randomUUID())
  const [editing, setEditing] = useState(false)
  const [showRecognition, setShowRecognition] = useState(false)
  const [savedIds, setSavedIds] = useState<Array<string>>([])
  const [recognitionMessage, setRecognitionMessage] = useState('')
  const { sources, useCommand } = useRepository()
  const recognition = useCommand('template.recognize', {
    mutationFn: async (data: FormData) => {
      data.set('expectedSubject', subject)
      const result = await recognizeIssueTemplate({ data })
      if (result.status === 'no-procedures') throw new Error(m.validation_no_procedures())
      if (result.status !== 'ok') throw result
      return result.template
    },
  })
  const save = useCommand('template.save', {
    mutationFn: (template: { name: string; titles: string }) =>
      savePersonalIssueTemplate(subject, id, template),
    onSuccess: () => refreshFamilies(client, [sources.templates(subject)]),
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

  const templatesById = new Map((query.data ?? []).map((template) => [template.id, template]))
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
          <h1>{m.procedure_template()}</h1>
          <Button
            size="sm"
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
            {editing ? m.collapse_editor() : m.add_template()}
          </Button>
        </header>
        {save.isSuccess && !editing && (
          <p className="col-span-full" role="status">
            {m.template_saved()}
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
                size="sm"
                variant="outline"
                className="min-h-11"
                aria-expanded={showRecognition}
                aria-controls={`${fieldId}-recognition`}
                onClick={() => setShowRecognition(!showRecognition)}
                disabled={recognition.isPending || save.isPending}
              >
                {m.recognize_from_document()}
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
                            setRecognitionMessage(m.procedures_recognized({ count: titles.length }))
                          },
                        })
                      }}
                    >
                      <FieldSet disabled={isSubmitting || recognition.isPending}>
                        <Field data-invalid={recognition.isError}>
                          <FieldLabel htmlFor={`${fieldId}-document`}>
                            {m.procedure_document()}
                          </FieldLabel>
                          <Input
                            id={`${fieldId}-document`}
                            name="document"
                            type="file"
                            accept={templateDocumentTypes.join(',')}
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
                            {m.procedure_document_extraction_notice()}
                          </FieldDescription>
                          {recognition.isError && (
                            <FieldError id={`${fieldId}-document-error`}>
                              {failureText(recognition.error)}
                            </FieldError>
                          )}
                        </Field>
                        <Button size="sm" variant="default" type="submit" className="w-fit">
                          {recognition.isPending ? m.recognizing() : m.recognize_procedures()}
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
                              <FieldLabel htmlFor={`${fieldId}-name`}>
                                {m.template_name()}
                              </FieldLabel>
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
                              <FieldLabel htmlFor={`${fieldId}-titles`}>
                                {m.procedure_name()}
                              </FieldLabel>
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
                                {m.procedure_count_instruction({
                                  count: templateTitles(field.state.value).length,
                                  max: maxTitles,
                                })}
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
                      <Button
                        size="sm"
                        variant="default"
                        type="submit"
                        className="min-h-11 w-fit"
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? m.saving() : m.save_template()}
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
          ) : query.isPending ? (
            <p role="status">{m.loading_templates()}</p>
          ) : !templates.length ? (
            <p className="text-sm text-muted-foreground">{m.procedure_template_not_saved()}</p>
          ) : (
            <Accordion className="border-y">
              {templates.map((template) => (
                <AccordionItem key={template.id} value={template.id}>
                  <AccordionTrigger className="min-h-12 items-center gap-3 px-2 hover:no-underline">
                    <span className="min-w-0 flex-1 break-words">{template.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {m.procedure_count({ count: template.titles.length })}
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
