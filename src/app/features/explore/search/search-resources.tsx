import * as m from '@/app/i18n/generated/messages.js'
import { failureText } from '@/app/feedback/failure-text'
import { queryOptions, useQuery } from '@tanstack/react-query'
import { useFormatForAria } from '@tanstack/react-hotkeys'
import { useDebouncer } from '@tanstack/react-pacer/debouncer'
import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { run } from '../../../../routes/functions/explore/search/search-resources.functions'
import {
  searchTermLimit,
  sortSearchHits,
  type SearchHit,
} from '../../../../contexts/explore/contracts/client'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/shadcn/components/ui/empty'
import { ResourceRow } from '../resource-row'
import { SearchTools, type SearchOptions } from './search-tools'
import { searchScope } from '../query-keys'

function searchOptions(subject: string, term: string, ownerId?: string) {
  return queryOptions({
    queryKey: [...searchScope(subject, ownerId ?? null), term],
    enabled: !!term,
    queryFn: async ({ signal }) => {
      const result = await run({ data: { subject, term, ...(ownerId ? { ownerId } : {}) }, signal })
      if (result.status !== 'ok') throw result
      return result.hits
    },
  })
}
export function ResourceSearch({
  subject,
  ownerId,
  term,
  onSearch,
  renderHit,
  kind,
  live = false,
  focusOnMount = false,
  options,
}: {
  subject: string
  ownerId?: string
  term: string
  onSearch: (term: string, replace?: boolean) => void
  renderHit: (hit: SearchHit) => ReactNode
  kind?: SearchHit['kind']
  live?: boolean
  focusOnMount?: boolean
  options?: SearchOptions
}) {
  const query = useQuery(searchOptions(subject, term, ownerId))
  const selectedKind = options?.kind ?? kind
  const matches = query.data?.filter((hit) => !selectedKind || hit.kind === selectedKind)
  const hits = options && matches ? sortSearchHits(matches, term, options.sort) : matches
  return (
    <div role="region" className="grid min-w-0 gap-4" aria-label={m.search_resources()}>
      <SearchForm
        key={JSON.stringify([subject, ownerId, kind])}
        term={term}
        live={live}
        focusOnMount={focusOnMount}
        label={kind === 'account' ? m.account_name() : m.account_repo_project_name()}
        onSearch={onSearch}
        refetch={() => void query.refetch()}
      />
      {options && <SearchTools key={subject} subject={subject} term={term} options={options} />}
      {term &&
        (query.isFetching ? (
          <p role="status">{m.searching()}</p>
        ) : query.isError ? (
          <p role="alert">
            {failureText(query.error)}
            <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
              {m.retry()}
            </Button>
          </p>
        ) : hits?.length ? (
          <ul className="resource-list">
            {hits.map((hit) => (
              <ResourceRow
                key={JSON.stringify([hit.kind, 'ownerId' in hit ? hit.ownerId : null, hit.id])}
                hit={hit}
              >
                {renderHit(hit)}
              </ResourceRow>
            ))}
          </ul>
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{m.no_accessible_matches()}</EmptyTitle>
              <EmptyDescription>{m.search_try_shorter()}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ))}
    </div>
  )
}

function SearchForm({
  term,
  live,
  focusOnMount,
  label,
  onSearch,
  refetch,
}: {
  term: string
  live: boolean
  focusOnMount: boolean
  label: string
  onSearch: (term: string, replace?: boolean) => void
  refetch: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const composing = useRef(false)
  const published = useRef(term)
  const search = useDebouncer(
    (text: string) => {
      if (text === term) return
      published.current = text
      onSearch(text, true)
    },
    { wait: 300 },
  )
  useEffect(() => {
    if (term === published.current) return
    search.cancel()
    published.current = term
    if (input.current) input.current.value = term
  }, [search, term])
  useEffect(() => {
    if (focusOnMount || (live && window.location.hash === '#search-input')) input.current?.focus()
  }, [live, focusOnMount])
  useEffect(() => () => search.cancel(), [search])
  const formatForAria = useFormatForAria()

  return (
    <form
      className="grid max-w-xl justify-items-start gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (composing.current || !input.current) return
        search.cancel()
        const text = input.current.value.trim()
        if (text && text === term) refetch()
        else {
          published.current = text
          onSearch(text)
        }
      }}
    >
      <label className="grid w-full gap-1">
        {label}
        <Input
          ref={input}
          id={live && !focusOnMount ? 'search-input' : undefined}
          name="term"
          type="search"
          maxLength={searchTermLimit}
          defaultValue={term}
          aria-keyshortcuts={live ? formatForAria('Mod+K') : undefined}
          onCompositionStart={() => {
            composing.current = true
            search.cancel()
          }}
          onCompositionEnd={(event) => {
            composing.current = false
            if (live) search.maybeExecute(event.currentTarget.value.trim())
          }}
          onChange={(event) => {
            if (live && !composing.current) search.maybeExecute(event.target.value.trim())
          }}
        />
      </label>
      <Button type="submit">{m.search_button()}</Button>
    </form>
  )
}
