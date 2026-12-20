import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { useRepository } from '../repository-use-repository.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Textarea } from '@/interfaces/shadcn/components/ui/textarea'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { RepositoryMarkdown } from '../repository-markdown.view'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { ReactNode, SubmitEvent } from 'react'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { run as readWiki } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/wiki/read-wiki.functions'
import { run as reviseWiki } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/wiki/revise-wiki.functions'
import type { WikiEdit } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'

import { run as renameWiki } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/wiki/rename-wiki.functions'

type Scope = { subject: string; repositoryId: string }
const wikiKey = ({ subject, repositoryId }: Scope) =>
  ['repository.wiki', subject, repositoryId] as const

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
  const query = useRepository().useView('wiki', {
    queryKey: [...wikiKey(scope), slug ?? null, version ?? null],
    queryFn: async ({ signal }) => {
      const result = await readWiki({ data: { ...scope, slug, version }, signal })
      if (result.status === 'not-found') return null
      if (result.status !== 'ok') throw result
      return result
    },
  })
  if (query.isPending) return <p role="status">{m.loading_wiki()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  if (!query.data) return <p role="status">{m.wiki_unavailable()}</p>
  if (query.data.pages)
    return (
      <section className="grid gap-4">
        <h2>{m.wiki_nav()}</h2>
        {query.data.pages.length ? (
          <ul className="resource-list">
            {query.data.pages.map((p) => (
              <li key={p.slug} className="resource-list-row break-words">
                {renderPage(p.slug, p.slug)}
                {m.version_suffix({ version: p.version })}
              </li>
            ))}
          </ul>
        ) : (
          <p className="resource-list-empty" role="status">
            {m.no_wiki_pages()}
          </p>
        )}
        {canWrite && <WikiForm scope={scope} />}
      </section>
    )
  const current = query.data.revision
  return (
    <section className="grid gap-4">
      <h2>{current.slug}</h2>
      <p>
        {m.version()} {current.version}
      </p>
      <RepositoryMarkdown content={current.content} label={m.wiki_content()} />
      <nav aria-label={m.wiki_version()} className="resource-tabs repository-tabs">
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
  const mutation = useRepository().useCommand('wiki.write', {
    mutationFn: async (edit: WikiEdit) => {
      const result = await reviseWiki({ data: { ...scope, ...edit } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => refreshFamilies(cache, [wikiKey(scope)]),
  })
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    mutation.mutate(
      {
        slug: current?.slug ?? formText(data.get('slug')),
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
          {m.wiki_path()}
          <Input name="slug" required maxLength={100} />
        </label>
      )}
      <label>
        {m.page_content()}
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
        {m.markdown_preview()}
      </Button>
      {preview && <RepositoryMarkdown content={content} label={m.markdown_preview()} />}
      <Button size="sm" variant="default" type="submit" disabled={mutation.isPending}>
        {current ? m.save_wiki_revision() : m.create_wiki_page()}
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
  const mutation = useRepository().useCommand('wiki.edit', {
    mutationFn: async (newSlug: string) => {
      const result = await renameWiki({
        data: { ...scope, slug, newSlug, expectedPathVersion: pathVersion },
      })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => refreshFamilies(cache, [wikiKey(scope)]),
  })
  return (
    <form
      className="grid max-w-md gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        mutation.mutate(formText(new FormData(e.currentTarget).get('newSlug')))
      }}
    >
      <label>
        {m.new_wiki_path()}
        <Input name="newSlug" required maxLength={100} />
      </label>
      <Button size="sm" variant="outline" type="submit" disabled={mutation.isPending}>
        {m.change_wiki_path()}
      </Button>
      {mutation.isError && <p role="alert">{failureText(mutation.error)}</p>}
    </form>
  )
}
