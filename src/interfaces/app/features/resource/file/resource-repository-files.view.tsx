import { refreshFamilies } from '../../../query/query-refresh.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/interfaces/shadcn/components/ui/dialog'
import { Paperclip, Upload } from 'lucide-react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/interfaces/shadcn/components/ui/collapsible'
import { CodeBlock, CodeBlockContent } from '@/interfaces/shadcn/components/ui/code-block'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/interfaces/shadcn/components/ui/field'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useId, useRef, useState } from 'react'
import type { ReactNode, SubmitEvent } from 'react'
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { run as readFiles } from '../../../../../contexts/operations/adapters/inbound/functions/resource/information/file/read-files.functions'
import { run as writeFile } from '../../../../../contexts/operations/adapters/inbound/functions/resource/information/file/write-file.functions'
import { Checkbox } from '@/interfaces/shadcn/components/ui/checkbox'
import { FileExtraction } from './resource-file-extraction.view'
import type { ExtractionTarget, Picker } from './resource-file-extraction.view'
import {
  maxExtractionSources,
  maxFileBytes,
} from '../../../../../contexts/operations/contracts/resource-client.api.ts'

type Scope = { subject: string; repositoryId: string }

const fileScope = ({ subject, repositoryId }: Scope) =>
  ['repository.files', subject, repositoryId] as const

/** Shared file summary and immutable revision queries within the active repository. */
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

/** Expose only authorized, current file summaries. A reference pins the selected revision. */
export function RepositoryDocumentTargets({
  scope,
  children,
}: {
  scope: Scope
  children: (
    targets: Array<{ fileId: string; id: string; title: string; version: number }>,
  ) => ReactNode
}) {
  const list = useQuery(fileOptions(scope))
  return children(list.isSuccess ? (list.data?.files ?? []) : [])
}

function RevisionChoice({
  picker,
  file,
}: {
  picker: Picker
  file: { fileId: string; id: string; title: string; version: number }
}) {
  const checked = picker.selected.some((s) => s.fileId === file.fileId && s.revisionId === file.id)
  return (
    <Checkbox
      checked={checked}
      disabled={picker.locked || (!checked && picker.selected.length >= maxExtractionSources)}
      aria-label={file.title + ' · ' + m.version() + ' ' + file.version}
      onCheckedChange={() =>
        picker.toggle({
          fileId: file.fileId,
          revisionId: file.id,
          title: file.title,
          version: file.version,
        })
      }
    />
  )
}

function EarlierRevisions({
  scope,
  fileId,
  current,
  picker,
}: {
  scope: Scope
  fileId: string
  current: string
  picker: Picker
}) {
  const [open, setOpen] = useState(false)
  const history = useQuery({ ...fileOptions(scope, fileId), enabled: open })
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="w-full">
      <CollapsibleTrigger render={<Button variant="ghost" size="sm" />}>
        {m.version_history()}
      </CollapsibleTrigger>
      <CollapsibleContent className="grid gap-3">
        {history.isPending ? (
          <p role="status">{m.loading_files()}</p>
        ) : history.isError ? (
          <p role="alert">{failureText(history.error)}</p>
        ) : (
          history.data?.revisions
            ?.filter((r) => r.id !== current && r.file)
            .map((r) => (
              <label className="flex gap-3 items-center" key={r.id}>
                <RevisionChoice picker={picker} file={r} />
                {m.version()} {r.version} · {r.file?.name}
              </label>
            ))
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}

export function RepositoryFileWorkspace({
  target,
  ownerId,
  scope,
  canWrite,
  renderFile,
}: {
  scope: Scope
  canWrite: boolean
  target?: ExtractionTarget
  ownerId: string
  renderFile: (id: string, title: string) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const list = useQuery(fileOptions(scope))
  const targets = list.isSuccess ? (list.data?.files ?? []) : []
  const upload = canWrite && (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Upload />
        {m.workspace_upload()}
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{m.workspace_upload()}</DialogTitle>
        <DialogDescription>{m.uploaded_file_versions_description()}</DialogDescription>
        <FileForm scope={scope} onCreated={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
  const files = (picker?: Picker) => (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{m.files_nav()}</h2>
        {upload}
      </div>
      {list.isPending ? (
        <p role="status" className="p-3">
          {m.loading_files()}
        </p>
      ) : list.isError ? (
        <p role="alert" className="p-3">
          {failureText(list.error)}{' '}
          <Button size="sm" onClick={() => void list.refetch()}>
            {m.retry()}
          </Button>
        </p>
      ) : !list.data ? (
        <p role="status">{m.file_unavailable()}</p>
      ) : targets.length ? (
        <ul className="divide-y">
          {targets.map((file) => (
            <li
              key={file.fileId}
              className="flex flex-wrap min-w-0 items-center gap-3 px-4 py-3 text-sm hover:bg-muted/40"
            >
              {picker && <RevisionChoice picker={picker} file={file} />}
              <Paperclip className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 break-words font-medium hover:underline">
                {renderFile(file.fileId, file.title)}
              </span>
              <span className="text-xs text-muted-foreground">
                {m.version()} {file.version}
              </span>
              {picker && file.version > 1 && (
                <EarlierRevisions
                  scope={scope}
                  fileId={file.fileId}
                  current={file.id}
                  picker={picker}
                />
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="resource-list-empty" role="status">
          {m.no_files()}
        </p>
      )}
    </>
  )
  return (
    <section className="grid min-w-0 gap-3">
      {target && list.data ? (
        <FileExtraction scope={{ ...scope, ownerId }} {...target}>
          {files}
        </FileExtraction>
      ) : (
        files()
      )}
    </section>
  )
}

export function RepositoryFiles({
  scope,
  canWrite,
  fileId,
  revisionId,
  renderRevisionLink,
}: {
  scope: Scope
  canWrite: boolean
  fileId: string
  revisionId?: string
  renderRevisionLink?: (id: string) => ReactNode
}) {
  const query = useQuery(fileOptions(scope, fileId))
  if (query.isPending) return <p role="status">{m.loading_files()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  if (!query.data) return <p role="status">{m.file_unavailable()}</p>
  if ('files' in query.data && query.data.files) return <p role="status">{m.file_unavailable()}</p>
  const revisions = query.data.revisions
  const latest = revisions.at(0)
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
            {renderRevisionLink?.(revision.id)}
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
    onSuccess: () => refreshFamilies(client, [fileScope(scope)]),
  })

  function submit(event: SubmitEvent<HTMLFormElement>) {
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
    const title = formText(data.get('title')).trim()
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

/** Only observe the file list mounted by the Content screen. Never persist titles in a commit. */
export function RepositoryFileLabel({ scope, fileId }: { scope: Scope; fileId: string }) {
  const list = useQuery({ ...fileOptions(scope), enabled: false })
  const title = list.isSuccess
    ? list.data?.files?.find((file) => file.fileId === fileId)?.title
    : undefined
  return title ? <>{title} · </> : null
}

/** A chooser can hand the fixed locator to a document without submitting an evidence operation. */
export function RepositoryEvidencePicker({
  scope,
  onPick,
}: {
  scope: Scope
  onPick?: (fileId: string, revisionId: string) => void
}) {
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
          onChange={
            onPick
              ? (event) => {
                  if (event.target.value) onPick(fileId, event.target.value)
                }
              : undefined
          }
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
