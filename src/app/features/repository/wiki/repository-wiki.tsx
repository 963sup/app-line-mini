import { Textarea } from '@/shadcn/components/ui/textarea'
import { failureText } from '@/app/feedback/failure-text'
import { RepositoryMarkdown } from '../repository-markdown'
import { useMutation, useQuery, useQueryClient, queryOptions } from '@tanstack/react-query'
import { useState, type ReactNode, type FormEvent } from 'react'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { run as readWiki } from '../../../../routes/functions/repository/wiki/read-wiki.functions'
import { run as reviseWiki } from '../../../../routes/functions/repository/wiki/revise-wiki.functions'
import type { WikiEdit } from '../../../../contexts/repository/contracts/client.ts'

import { run as renameWiki } from '../../../../routes/functions/repository/wiki/rename-wiki.functions'
type Scope = { subject: string; repositoryId: string }
const wikiKey = ({ subject, repositoryId }: Scope) =>
  ['repository.wiki', subject, repositoryId] as const
function wikiOptions(scope: Scope, slug?: string, version?: number) {
  return queryOptions({
    queryKey: [...wikiKey(scope), slug ?? null, version ?? null],
    queryFn: async ({ signal }) => {
      const result = await readWiki({ data: { ...scope, slug, version }, signal })
      if (result.status === 'not-found') return null
      if (result.status !== 'ok') throw result
      return result
    },
  })
}

export function RepositoryWiki({
  scope,
  slug,
  version,
  canWrite,
  renderPage,
}: {
  scope: Scope
  slug?: string
  version?: number
  canWrite: boolean
  renderPage: (slug: string, label: string, version?: number) => ReactNode
}) {
  const query = useQuery(wikiOptions(scope, slug, version))
  if (query.isPending) return <p role="status">載入 Wiki…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  if (!query.data) return <p role="status">找不到可讀的 Wiki 頁面或版本。</p>
  if (query.data.pages)
    return (
      <section className="grid gap-4">
        <h2>Wiki</h2>
        {query.data.pages.length ? (
          <ul className="resource-list">
            {query.data.pages.map((p) => (
              <li key={p.slug} className="resource-list-row break-words">
                {renderPage(p.slug, p.slug)} · 版本 {p.version}
              </li>
            ))}
          </ul>
        ) : (
          <p className="resource-list-empty" role="status">
            尚無 Wiki 頁面。
          </p>
        )}
        {canWrite && <WikiForm scope={scope} />}
      </section>
    )
  const current = query.data.revision
  return (
    <section className="grid gap-4">
      <h2>{current.slug}</h2>
      <p>版本 {current.version}</p>
      <RepositoryMarkdown content={current.content} label="Wiki 內容" />
      <nav aria-label="Wiki 版本" className="resource-tabs repository-tabs">
        {current.version > 1 && renderPage(current.slug, '上一版本', current.version - 1)}
        {version
          ? renderPage(current.slug, '最新版本')
          : renderPage(current.slug, '此版本的固定連結', current.version)}
      </nav>
      {canWrite && !version && (
        <>
          <WikiForm key={current.slug + current.version} scope={scope} current={current} />
          <RenameWiki
            key={current.pathVersion}
            scope={scope}
            slug={current.slug}
            pathVersion={current.pathVersion}
          />
        </>
      )}
    </section>
  )
}
/** Uses the shared textarea treatment with the larger document-editing minimum height. */
function WikiForm({
  scope,
  current,
}: {
  scope: Scope
  current?: { slug: string; version: number; content: string }
}) {
  const cache = useQueryClient()
  const [content, setContent] = useState(current?.content ?? '')
  const [preview, setPreview] = useState(false)
  const mutation = useMutation({
    mutationFn: async (edit: WikiEdit) => {
      const result = await reviseWiki({ data: { ...scope, ...edit } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: wikiKey(scope) }),
  })
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    mutation.mutate(
      {
        slug: current?.slug ?? String(data.get('slug')),
        content,
        expectedVersion: current?.version ?? 0,
      },
      {
        onSuccess: () => {
          if (!current) {
            form.reset()
            setContent('')
            setPreview(false)
          }
        },
      },
    )
  }
  return (
    <form className="grid gap-2 max-w-2xl" onSubmit={submit}>
      {!current && (
        <label>
          Wiki 路徑
          <Input name="slug" required maxLength={100} />
        </label>
      )}
      <label>
        頁面內容
        <Textarea
          className="min-h-28"
          name="content"
          required
          maxLength={65536}
          value={content}
          onChange={(event) => setContent(event.target.value)}
        />
      </label>
      <Button
        size="sm"
        variant="outline"
        type="button"
        aria-expanded={preview}
        onClick={() => setPreview(!preview)}
      >
        Markdown 預覽
      </Button>
      {preview && <RepositoryMarkdown content={content} label="Markdown 預覽" />}
      <Button size="sm" variant="default" type="submit" disabled={mutation.isPending}>
        {current ? '儲存 Wiki 修訂' : '建立 Wiki 頁面'}
      </Button>
      {mutation.isError && <p role="alert">{failureText(mutation.error)}</p>}
    </form>
  )
}

function RenameWiki({
  scope,
  slug,
  pathVersion,
}: {
  scope: Scope
  slug: string
  pathVersion: number
}) {
  const cache = useQueryClient()
  const mutation = useMutation({
    mutationFn: async (newSlug: string) => {
      const result = await renameWiki({
        data: { ...scope, slug, newSlug, expectedPathVersion: pathVersion },
      })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: wikiKey(scope) }),
  })
  return (
    <form
      className="grid max-w-md gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        mutation.mutate(String(new FormData(e.currentTarget).get('newSlug')))
      }}
    >
      <label>
        新 Wiki 路徑
        <Input name="newSlug" required maxLength={100} />
      </label>
      <Button size="sm" variant="outline" type="submit" disabled={mutation.isPending}>
        變更 Wiki 路徑
      </Button>
      {mutation.isError && <p role="alert">{failureText(mutation.error)}</p>}
    </form>
  )
}
