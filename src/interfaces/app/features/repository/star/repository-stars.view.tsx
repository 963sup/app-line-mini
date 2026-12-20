import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import { repositoryKeys } from '../repository-query-keys.model'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { useRepository } from '../repository-use-repository.model'
import { formatDate } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Star } from 'lucide-react'
import { Checkbox } from '@/interfaces/shadcn/components/ui/checkbox'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { queryOptions, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { run as read } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/star/read-stars.functions'
import { readLists } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/star/read-star-lists.functions'
import { run as set } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/star/set-star.functions'
import { updateList } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/star/update-star-list.functions'
import type { StarredRepository } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'

function starOptions(subject: string, repositoryId?: string, profileId = subject) {
  return queryOptions({
    queryKey: repositoryId
      ? repositoryKeys.starResult(subject, 'summary', repositoryId)
      : repositoryKeys.starResult(subject, 'profile', profileId),
    queryFn: async ({ signal }) => {
      const result = await read({
        data: repositoryId ? { subject, repositoryId } : { subject, profileId },
        signal,
      })
      if (result.status !== 'ok') throw result
      return result
    },
  })
}
export function RepositoryStar({
  subject,
  repositoryId,
}: {
  subject: string
  repositoryId: string
}) {
  const query = useRepository().useView('stars', starOptions(subject, repositoryId))
  if (query.isPending) return <p role="status">{m.loading_stars()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  if (!query.data.summary) return null
  const { starred, count } = query.data.summary
  return (
    <StarToggle
      compact
      subject={subject}
      repositoryId={repositoryId}
      starred={starred}
      count={count}
    />
  )
}

export function StarToggle({
  subject,
  repositoryId,
  starred,
  compact = false,
  count,
}: {
  subject: string
  repositoryId: string
  starred: boolean
  compact?: boolean
  count?: number
}) {
  const client = useQueryClient()
  const { sources, useCommand } = useRepository()
  const change = useCommand('star.change', {
    mutationFn: async (inputStarred: boolean) => {
      const result = await set({ data: { subject, repositoryId, starred: inputStarred } })
      if (result.status !== 'ok') throw result
    },
    onSettled: () =>
      refreshFamilies(client, [
        sources.stars(subject),
        sources.contributorViews(subject, repositoryId),
      ]),
  })
  return (
    <div>
      <Button
        size="sm"
        variant="outline"
        aria-pressed={starred}
        disabled={change.isPending}
        onClick={() => change.mutate(!starred)}
      >
        <Star aria-hidden="true" className={starred ? 'fill-current' : undefined} />
        {count === undefined ? (
          starred ? (
            m.unstar_zh()
          ) : (
            m.star_zh()
          )
        ) : (
          <span className={compact ? 'sr-only sm:not-sr-only' : undefined}>
            {(starred ? m.unstar_zh() : m.star_zh()) + ' · ' + count}
          </span>
        )}
      </Button>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </div>
  )
}
type StarFilters = Partial<Record<'term' | 'list' | 'kind' | 'language' | 'sort', string>>

export function ProfileStars({
  subject,
  profileId = subject,
  renderLink,
  filters,
  onFilter: filter,
}: {
  subject: string
  profileId?: string
  filters: StarFilters
  onFilter: (key: keyof StarFilters, value: string) => void
  renderLink: (repo: StarredRepository) => ReactNode
}) {
  const { sources, useView, useCommand } = useRepository()
  const query = useView('stars', starOptions(subject, undefined, profileId))
  const client = useQueryClient()
  const [name, setName] = useState('')
  const { term = '', list = '', kind = '', language = '', sort = 'recent' } = filters
  const own = profileId === subject
  const [listSort, setListSort] = useState('recent')
  const listKey = sources.starLists(subject)
  const catalog = useView('stars', {
    enabled: own,
    queryKey: listKey,
    queryFn: async () => {
      const result = await readLists({ data: { subject } })
      if (result.status !== 'ok') throw result
      return result.names
    },
  })
  const change = useCommand('star.organize', {
    mutationFn: async (input: { name: string; repositoryId?: string; included?: boolean }) => {
      const result = await updateList({ data: { subject, ...input } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async (_, input) => {
      if (!input.repositoryId) setName('')
      await refreshFamilies(client, [sources.stars(subject)])
    },
  })
  if (query.isPending) return <p role="status">{m.loading_stars()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  const rows = (query.data.repositories ?? [])
    .filter(
      (row) =>
        (!language || row.languages?.includes(language)) &&
        (!list || row.lists?.includes(list)) &&
        (!kind || !!row.archived === (kind === 'archived')) &&
        (row.ownerId + '/' + row.name)
          .toLocaleLowerCase()
          .includes(term.trim().toLocaleLowerCase()),
    )
    .sort(
      (a, b) =>
        (sort === 'recent'
          ? (b.starredAt ?? 0) - (a.starredAt ?? 0)
          : sort === 'stars'
            ? (b.count ?? 0) - (a.count ?? 0)
            : 0) ||
        a.name.localeCompare(b.name) ||
        a.id.localeCompare(b.id),
    )
  return (
    <section aria-label={m.starred_repositories()} className="grid gap-4">
      {own && (
        <>
          <h2>Lists {catalog.data && '(' + catalog.data.length + ')'}</h2>
          {Boolean(catalog.data?.length) && (
            <div>
              <label>
                {m.list_sort()}{' '}
                <NativeSelect value={listSort} onChange={(e) => setListSort(e.target.value)}>
                  <NativeSelectOption value="recent">{m.recently_created()}</NativeSelectOption>
                  <NativeSelectOption value="name">{m.name()}</NativeSelectOption>
                </NativeSelect>
              </label>
              <ul>
                {(listSort === 'name'
                  ? [...(catalog.data ?? [])].sort((a, b) => a.localeCompare(b))
                  : [...(catalog.data ?? [])].reverse()
                ).map((n) => (
                  <li key={n}>
                    <Button
                      size="sm"
                      variant="outline"
                      type="button"
                      onClick={() => filter('list', n)}
                    >
                      {n}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {catalog.isError && <p role="alert">{failureText(catalog.error)}</p>}
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (name.trim()) change.mutate({ name: name.trim() })
            }}
          >
            <label>
              {m.list_name()}{' '}
              <Input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <Button
              size="sm"
              variant="default"
              type="submit"
              disabled={!name.trim() || change.isPending}
            >
              {m.create_list()}
            </Button>
          </form>
          {catalog.data?.length === 0 && <p>{m.first_star_list()}</p>}
        </>
      )}
      <h2>{m.stars()}</h2>
      <div className="flex flex-wrap gap-3">
        <label>
          {m.search_stars()} <Input value={term} onChange={(e) => filter('term', e.target.value)} />
        </label>
        {own && (
          <label>
            {m.list()}{' '}
            <NativeSelect value={list} onChange={(e) => filter('list', e.target.value)}>
              <NativeSelectOption value="">{m.all()}</NativeSelectOption>
              {catalog.data
                ?.slice()
                .sort()
                .map((n) => (
                  <NativeSelectOption key={n}>{n}</NativeSelectOption>
                ))}
            </NativeSelect>
          </label>
        )}
        <label>
          {m.language_label()}{' '}
          <NativeSelect value={language} onChange={(e) => filter('language', e.target.value)}>
            <NativeSelectOption value="">{m.all()}</NativeSelectOption>
            {[...new Set(query.data.repositories?.flatMap((r) => r.languages ?? []))]
              .sort()
              .map((lang) => (
                <NativeSelectOption key={lang}>{lang}</NativeSelectOption>
              ))}
          </NativeSelect>
        </label>
        <label>
          {m.type()}{' '}
          <NativeSelect value={kind} onChange={(e) => filter('kind', e.target.value)}>
            <NativeSelectOption value="">{m.all()}</NativeSelectOption>
            <NativeSelectOption value="active">{m.in_use()}</NativeSelectOption>
            <NativeSelectOption value="archived">{m.archived()}</NativeSelectOption>
          </NativeSelect>
        </label>
        <label>
          {m.sort()}{' '}
          <NativeSelect value={sort} onChange={(e) => filter('sort', e.target.value)}>
            <NativeSelectOption value="recent">{m.recently_starred()}</NativeSelectOption>
            <NativeSelectOption value="name">{m.name()}</NativeSelectOption>
            <NativeSelectOption value="stars">{m.star_count()}</NativeSelectOption>
          </NativeSelect>
        </label>
      </div>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      {rows.length ? (
        <ul className="resource-list">
          {rows.map((row) => (
            <li key={row.id} className="resource-list-row grid gap-2">
              {renderLink(row)}
              {row.description && <p>{row.description}</p>}
              <small>
                {row.languages?.join(' · ')}{' '}
                {row.modifiedAt && m.updated_at({ date: formatDate(row.modifiedAt) })}
              </small>
              <StarToggle
                subject={subject}
                repositoryId={row.id}
                starred={!!row.viewerStarred}
                count={row.count}
              />
              {own && !!catalog.data?.length && (
                <details>
                  <summary>{m.add_to_list()}</summary>
                  {catalog.data.map((n) => (
                    <label key={n} className="flex items-center gap-2">
                      <Checkbox
                        aria-label={n}
                        checked={
                          change.isPending &&
                          change.variables.repositoryId === row.id &&
                          change.variables.name === n
                            ? change.variables.included
                            : (row.lists?.includes(n) ?? false)
                        }
                        disabled={change.isPending}
                        onCheckedChange={(checked) =>
                          change.mutate({
                            name: n,
                            repositoryId: row.id,
                            included: checked,
                          })
                        }
                      />
                      {n}
                    </label>
                  ))}
                </details>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>
          {query.data.repositories?.length
            ? m.no_matching_stars()
            : m.no_visible_starred_repositories()}
        </p>
      )}
    </section>
  )
}
