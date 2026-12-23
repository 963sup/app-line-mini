import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { useRepository } from '../repository-use-repository.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Textarea } from '@/interfaces/shadcn/components/ui/textarea'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { RepositoryMarkdown } from '../repository-markdown.view'
import { useQueryClient } from '@tanstack/react-query'
import { FileText } from 'lucide-react'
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

function useWiki(scope: Scope, slug?: string, version?: number) {
  return useRepository().useView('wiki', {
    queryKey: [...wikiKey(scope), slug ?? null, version ?? null],
    queryFn: async ({ signal }) => {
      const result = await readWiki({ data: { ...scope, slug, version }, signal })
      if (result.status === 'not-found') return null
      if (result.status !== 'ok') throw result
      return result
    },
  })
}

function PageDirectory({
  scope,
  renderPage,
}: Pick<Parameters<typeof RepositoryWiki>[0], 'scope' | 'renderPage'>) {
  const query = useWiki(scope)
  const [term, setTerm] = useState('')
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  if (!query.data?.pages) return null
  const pages = query.data.pages.filter((page) =>
    page.slug.toLowerCase().includes(term.trim().toLowerCase()),
  )
  return (
    <aside className="grid min-w-0 content-start gap-2">
      <h3 className="font-semibold">{m.wiki_list()}</h3>
      <Input
        type="search"
        aria-label={m.repo_search_pages()}
        placeholder={m.repo_search_pages()}
        value={term}
        onChange={(e) => setTerm(e.target.value)}
      />
      <nav
        aria-label={m.wiki_list()}
        className="grid min-w-0 gap-1 text-sm [&_a]:rounded-md [&_a]:p-2 [&_a:hover]:bg-muted [&_a[aria-current]]:bg-muted"
      >
        {pages.map((page) => (
          <div className="grid min-w-0 wrap-anywhere" key={page.slug}>
            {renderPage(page.slug, page.slug)}
          </div>
        ))}
        {!pages.length && <p>{m.repo_no_matches()}</p>}
      </nav>
    </aside>
  )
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
  const query = useWiki(scope, slug, version)
  const [term, setTerm] = useState('')
  if (query.isPending) return <p role="status">{m.loading_wiki()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  if (!query.data) return <p role="status">{m.wiki_unavailable()}</p>
  if (query.data.pages) {
    const pages = query.data.pages.filter((p) =>
      p.slug.toLowerCase().includes(term.trim().toLowerCase()),
    )
    return (
      <section className="grid gap-4">
        <h2>{m.wiki_nav()}</h2>
        <Input
          type="search"
          aria-label={m.repo_search_pages()}
          placeholder={m.repo_search_pages()}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
        {pages.length ? (
          <ul className="resource-list">
            {pages.map((p) => (
              <li key={p.slug} className="resource-list-row flex min-w-0 items-center gap-2">
                <FileText aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 font-medium wrap-anywhere">
                  {renderPage(p.slug, p.slug)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {m.version_suffix({ version: p.version })}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="resource-list-empty" role="status">
            {term ? m.repo_no_matches() : m.no_wiki_pages()}
          </p>
        )}
        {canWrite && (
          <details className="ui-panel">
            <summary className="cursor-pointer font-medium">{m.create_wiki_page()}</summary>
            <WikiForm scope={scope} />
          </details>
        )}
      </section>
    )
  }
  const current = query.data.revision
  return (
    <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_14rem]">
      <section className="grid min-w-0 gap-4">
        <h2 className="text-xl font-semibold">{current.slug}</h2>
        <p>
          {m.version()} {current.version}
        </p>
        <RepositoryMarkdown content={current.content} label={m.wiki_content()} />
        <nav aria-label={m.wiki_version()} className="resource-tabs repository-tabs">
          {current.version > 1 && renderPage(current.slug, m.repo_previous(), current.version - 1)}
          {version
            ? renderPage(current.slug, m.repo_latest_version())
            : renderPage(current.slug, m.repo_permalink(), current.version)}
        </nav>
        {canWrite && !version && (
          <details className="ui-panel" key={current.slug}>
            <summary className="cursor-pointer font-medium">{m.repo_edit_page()}</summary>
            <WikiForm key={current.slug + current.version} scope={scope} current={current} />
            <RenameWiki
              key={current.pathVersion}
              scope={scope}
              slug={current.slug}
              pathVersion={current.pathVersion}
            />
          </details>
        )}
      </section>
      <PageDirectory scope={scope} renderPage={renderPage} />
    </div>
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
