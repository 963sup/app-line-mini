import { type FormEvent, type ReactNode, useRef, useState } from 'react'
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../shadcn/components/ui/button'
import { Input } from '../../../shadcn/components/ui/input'
import { run as readDocuments } from '../adapters/in/read-documents.functions'
import { run as writeDocument } from '../adapters/in/write-document.functions'
import type { DocumentWrite } from '../domain/document/document'

type Scope = { subject: string; repositoryId: string }

const documentScope = ({ subject, repositoryId }: Scope) =>
  ['repository.documents', subject, repositoryId] as const

function documentOptions(scope: Scope, documentId?: string) {
  return queryOptions({
    queryKey: [...documentScope(scope), documentId ?? null],
    queryFn: async ({ signal }) => {
      const result = await readDocuments({ data: { ...scope, documentId }, signal })
      if (result.status === 'not-found') return null
      if (result.status !== 'ok') throw new Error(result.status)
      return result
    },
  })
}

export function RepositoryDocuments({
  scope,
  canWrite,
  documentId,
  revisionId,
  renderDocument,
}: {
  scope: Scope
  canWrite: boolean
  documentId?: string
  revisionId?: string
  renderDocument?: (id: string, title: string) => ReactNode
}) {
  const query = useQuery(documentOptions(scope, documentId))
  if (query.isPending) return <p role="status">載入文件…</p>
  if (query.isError)
    return (
      <p role="alert">
        {String(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  if (!query.data) return <p role="status">找不到可存取的文件。</p>
  if ('documents' in query.data && query.data.documents) {
    return (
      <section className="grid gap-4">
        <h2 className="text-lg font-semibold">Documents</h2>
        {canWrite && <DocumentForm scope={scope} />}
        {query.data.documents.length ? (
          <ul className="divide-y">
            {query.data.documents.map((document) => (
              <li key={document.documentId} className="flex justify-between py-2">
                {renderDocument?.(document.documentId, document.title)}
                <span className="text-muted-foreground">版本 {document.version}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>尚無文件。</p>
        )}
      </section>
    )
  }
  const revisions = query.data.revisions ?? []
  const latest = revisions[0]
  if (!latest) return <p role="status">找不到可存取的文件。</p>
  return (
    <section className="grid gap-4">
      <h2 className="text-lg font-semibold">{latest.title}</h2>
      {canWrite && <DocumentForm key={latest.id} scope={scope} current={latest} />}
      <h3 className="font-semibold">版本歷史</h3>
      {revisions.map((revision, index) => (
        <details
          id={revision.id}
          key={revision.id}
          open={revisionId ? revision.id === revisionId : index === 0}
          className="rounded border p-3"
        >
          <summary>版本 {revision.version}</summary>
          <pre className="mt-2 whitespace-pre-wrap break-words">{revision.content}</pre>
        </details>
      ))}
    </section>
  )
}

function DocumentForm({
  scope,
  current,
}: {
  scope: Scope
  current?: { documentId: string; version: number; content: string }
}) {
  const client = useQueryClient()
  const last = useRef<{ payload: string; id: string } | null>(null)
  const mutation = useMutation({
    mutationFn: async (intent: DocumentWrite) => {
      const result = await writeDocument({ data: { ...intent, repositoryId: scope.repositoryId } })
      if (result.status !== 'ok') throw new Error(result.status)
    },
    onSuccess: () => client.invalidateQueries({ queryKey: documentScope(scope) }),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending) return
    const form = event.currentTarget
    const data = new FormData(form)
    const content = String(data.get('content') ?? '')
    const title = String(data.get('title') ?? '').trim()
    const payload = JSON.stringify([title, content])
    if (last.current?.payload !== payload) last.current = { payload, id: crypto.randomUUID() }
    mutation.mutate(
      current
        ? {
            action: 'revise',
            requestId: last.current.id,
            content,
            documentId: current.documentId,
            expectedVersion: current.version,
          }
        : { action: 'create', requestId: last.current.id, content, title },
      {
        onSuccess: () => {
          if (!current) form.reset()
          last.current = null
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="grid max-w-2xl gap-3">
      {!current && (
        <label className="grid gap-1">
          文件名稱
          <Input name="title" maxLength={512} required disabled={mutation.isPending} />
        </label>
      )}
      <label className="grid gap-1">
        {current ? '新版本內容' : '文件內容'}
        <textarea
          name="content"
          className="min-h-28 rounded-md border bg-background p-2"
          maxLength={65536}
          required
          defaultValue={current?.content}
          disabled={mutation.isPending}
        />
      </label>
      {mutation.isError && <p role="alert">{mutation.error.message}</p>}
      <Button type="submit" className="w-fit" disabled={mutation.isPending}>
        {current ? '追加版本' : '建立文件'}
      </Button>
    </form>
  )
}

export function RepositoryEvidencePicker({ scope }: { scope: Scope }) {
  const [documentId, setDocumentId] = useState('')
  const list = useQuery(documentOptions(scope))
  const history = useQuery({ ...documentOptions(scope, documentId), enabled: !!documentId })
  return (
    <>
      <label className="grid gap-1">
        證據文件
        <select
          name="documentId"
          required
          value={documentId}
          onChange={(event) => setDocumentId(event.target.value)}
        >
          <option value="">選擇文件</option>
          {list.data?.documents?.map((doc) => (
            <option key={doc.documentId} value={doc.documentId}>
              {doc.title}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1">
        證據版本
        <select
          key={documentId}
          name="revisionId"
          required
          defaultValue=""
          disabled={!history.data?.revisions?.length}
        >
          <option value="">選擇版本</option>
          {history.data?.revisions?.map((version) => (
            <option key={version.id} value={version.id}>
              版本 {version.version}
            </option>
          ))}
        </select>
      </label>
      {(list.isError || history.isError) && <p role="alert">{String(list.error ?? history.error)}</p>}
    </>
  )
}
