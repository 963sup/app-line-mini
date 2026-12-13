import * as m from '@/app/i18n/generated/messages.js'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/shadcn/components/ui/collapsible'
import { CodeBlock, CodeBlockContent } from '@/shadcn/components/ui/code-block'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/shadcn/components/ui/field'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '@/app/feedback/failure-text'
import { type FormEvent, type ReactNode, useId, useRef, useState } from 'react'
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { run as readFiles } from '../../../../routes/functions/content/file/read-files.functions'
import { run as writeFile } from '../../../../routes/functions/content/file/write-file.functions'
import { maxFileBytes } from '../../../../contexts/content/contracts/client.ts'

type Scope = { subject: string; repositoryId: string }

export const fileScope = ({ subject, repositoryId }: Scope) =>
  ['repository.files', subject, repositoryId] as const

function fileOptions(scope: Scope, fileId?: string) {
  return queryOptions({
    queryKey: [...fileScope(scope), fileId ?? null],
    queryFn: async ({ signal }) => {
      const result = await readFiles({ data: { ...scope, fileId }, signal })
      if (result.status === 'not-found') return null
      if (result.status !== 'ok') throw result
      return result
    },
  })
}

export function RepositoryFiles({
  scope,
  canWrite,
  fileId,
  revisionId,
  renderFile,
  showVersions = true,
}: {
  scope: Scope
  canWrite: boolean
  fileId?: string
  revisionId?: string
  renderFile?: (id: string, title: string) => ReactNode
  showVersions?: boolean
}) {
  const query = useQuery(fileOptions(scope, fileId))
  const [newFileOpen, setNewFileOpen] = useState(false)
  const newFileTrigger = useRef<HTMLButtonElement>(null)
  if (query.isPending) return <p role="status">{m.loading_files()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  if (!query.data) return <p role="status">{m.file_unavailable()}</p>
  if ('files' in query.data && query.data.files) {
    return (
      <section className="grid gap-4">
        <h2 className="text-lg font-semibold">{m.files_nav()}</h2>
        {canWrite && (
          <Collapsible open={newFileOpen} onOpenChange={setNewFileOpen}>
            <CollapsibleTrigger
              render={<Button size="sm" variant="outline" ref={newFileTrigger} />}
            >
              New file
            </CollapsibleTrigger>
            <CollapsibleContent keepMounted className="mt-3">
              <FileForm
                scope={scope}
                onCreated={() => {
                  setNewFileOpen(false)
                  newFileTrigger.current?.focus()
                }}
              />
            </CollapsibleContent>
          </Collapsible>
        )}
        {query.data.files.length ? (
          <ul className="resource-list">
            {query.data.files.map((file) => (
              <li
                key={file.fileId}
                className="resource-list-row flex flex-wrap justify-between gap-2"
              >
                {renderFile?.(file.fileId, file.title)}
                {showVersions && (
                  <span className="text-muted-foreground">
                    {m.version()} {file.version}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="resource-list-empty" role="status">
            {m.no_files()}
          </p>
        )}
      </section>
    )
  }
  const revisions = query.data.revisions ?? []
  const latest = revisions[0]
  if (!latest) return <p role="status">{m.file_unavailable()}</p>
  return (
    <section className="grid gap-4">
      <h2 className="text-lg font-semibold">{latest.title}</h2>
      {canWrite && <FileForm key={latest.id} scope={scope} current={latest} />}
      <h3 className="font-semibold">{m.version_history()}</h3>
      {revisions.map((revision, index) => {
        const initiallyOpen = revisionId ? revision.id === revisionId : index === 0
        return (
          <Collapsible
            id={revision.id}
            key={JSON.stringify([revision.id, revisionId, initiallyOpen])}
            defaultOpen={initiallyOpen}
            className="border-b py-3"
          >
            <CollapsibleTrigger render={<Button variant="ghost" size="sm" />}>
              {m.version()} {revision.version}
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2">
              {revision.file ? (
                <a
                  className="underline"
                  href={
                    '/api/repository/files/download?' +
                    new URLSearchParams({
                      repositoryId: scope.repositoryId,
                      fileId: revision.fileId,
                      revisionId: revision.id,
                    })
                  }
                >
                  {m.download()} {revision.file.name}
                </a>
              ) : (
                <CodeBlock>
                  <CodeBlockContent>{revision.content}</CodeBlockContent>
                </CodeBlock>
              )}
            </CollapsibleContent>
          </Collapsible>
        )
      })}
    </section>
  )
}

function FileForm({
  scope,
  current,
  onCreated,
}: {
  scope: Scope
  current?: { fileId: string; version: number }
  onCreated?: () => void
}) {
  const client = useQueryClient()
  const fieldId = useId()
  const [fileError, setFileError] = useState<string>()
  const last = useRef<{ file: File; title: string; id: string } | null>(null)
  const mutation = useMutation({
    mutationFn: async (data: FormData) => {
      const result = await writeFile({ data })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => client.invalidateQueries({ queryKey: fileScope(scope) }),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending) return
    const form = event.currentTarget
    const data = new FormData(form)
    const file = form.querySelector('input[type=file]') as HTMLInputElement
    const selected = file.files?.[0]
    if (!selected) return
    if (selected.size > maxFileBytes || !selected.size) {
      setFileError(m.validation_file_size())
      file.focus()
      return
    }
    const title = String(data.get('title') ?? '').trim()
    if (last.current?.file !== selected || last.current.title !== title)
      last.current = { file: selected, title, id: crypto.randomUUID() }
    data.set('action', current ? 'revise' : 'create')
    data.set('requestId', last.current.id)
    data.set('repositoryId', scope.repositoryId)
    if (current) {
      data.set('fileId', current.fileId)
      data.set('expectedVersion', String(current.version))
    }
    mutation.mutate(data, {
      onSuccess: () => {
        if (!current) {
          form.reset()
          onCreated?.()
        }
        last.current = null
      },
    })
  }

  return (
    <form onSubmit={submit} className="grid max-w-2xl gap-3">
      <FieldGroup className="gap-3">
        {!current && (
          <Field>
            <FieldLabel htmlFor={fieldId + '-title'}>{m.file_name()}</FieldLabel>
            <Input
              id={fieldId + '-title'}
              name="title"
              maxLength={512}
              required
              disabled={mutation.isPending}
            />
          </Field>
        )}
        <Field data-invalid={!!fileError}>
          <FieldLabel htmlFor={fieldId}>
            {current ? m.new_version_file() : m.upload_file()}
          </FieldLabel>
          <Input
            id={fieldId}
            name="file"
            type="file"
            required
            disabled={mutation.isPending}
            aria-invalid={!!fileError}
            aria-describedby={fieldId + (fileError ? '-error' : '-help')}
            onChange={() => setFileError(undefined)}
          />
          {fileError ? (
            <FieldError id={fieldId + '-error'}>{fileError}</FieldError>
          ) : (
            <FieldDescription id={fieldId + '-help'}>{m.file_size_limit()}</FieldDescription>
          )}
        </Field>
        {mutation.isError && <FieldError>{failureText(mutation.error)}</FieldError>}
      </FieldGroup>
      <Button
        size="sm"
        variant="default"
        type="submit"
        className="w-fit"
        disabled={mutation.isPending}
      >
        {current ? m.append_version() : m.create_file()}
      </Button>
    </form>
  )
}

export function RepositoryEvidencePicker({ scope }: { scope: Scope }) {
  const [fileId, setFileId] = useState('')
  const list = useQuery(fileOptions(scope))
  const history = useQuery({ ...fileOptions(scope, fileId), enabled: !!fileId })
  return (
    <>
      <label className="grid gap-1">
        {m.evidence_file()}
        <NativeSelect
          name="fileId"
          required
          value={fileId}
          onChange={(event) => setFileId(event.target.value)}
        >
          <NativeSelectOption value="">{m.select_file()}</NativeSelectOption>
          {list.data?.files?.map((doc) => (
            <NativeSelectOption key={doc.fileId} value={doc.fileId}>
              {doc.title}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      <label className="grid gap-1">
        {m.evidence_revision()}
        <NativeSelect
          key={fileId}
          name="revisionId"
          required
          defaultValue=""
          disabled={!history.data?.revisions?.length}
        >
          <NativeSelectOption value="">{m.select_version()}</NativeSelectOption>
          {history.data?.revisions?.map((version) => (
            <NativeSelectOption key={version.id} value={version.id}>
              {m.version()} {version.version}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      {(list.isError || history.isError) && (
        <p role="alert">{String(list.error ?? history.error)}</p>
      )}
    </>
  )
}
