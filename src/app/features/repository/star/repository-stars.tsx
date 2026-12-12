import { Star } from 'lucide-react'
import { Checkbox } from '@/shadcn/components/ui/checkbox'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'
import { useState, type ReactNode } from 'react'
import { queryOptions, useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { run as read } from '../../../../routes/functions/repository/star/read-stars.functions'
import {
  run as set,
  readLists,
  updateList,
} from '../../../../routes/functions/repository/star/set-star.functions'
import type { StarredRepository } from '../../../../contexts/repository/contracts/client.ts'
const keys = (subject: string) => ['repository.read-stars', subject] as const
function starOptions(subject: string, repositoryId?: string, profileId = subject) {
  return queryOptions({
    queryKey: [...keys(subject), repositoryId ?? null, profileId],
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
  const query = useQuery(starOptions(subject, repositoryId))
  if (query.isPending) return <p role="status">載入星標…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  if (!query.data.summary) return null
  const { starred, count } = query.data.summary
  return (
    <StarToggle subject={subject} repositoryId={repositoryId} starred={starred} count={count} />
  )
}

export function StarToggle({
  subject,
  repositoryId,
  starred,
  count,
}: {
  subject: string
  repositoryId: string
  starred: boolean
  count?: number
}) {
  const client = useQueryClient()
  const change = useMutation({
    mutationFn: async (starred: boolean) => {
      const result = await set({ data: { subject, repositoryId, starred } })
      if (result.status !== 'ok') throw result
    },
    onSettled: () => client.invalidateQueries({ queryKey: keys(subject) }),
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
        {count === undefined
          ? starred
            ? 'Starred'
            : 'Star'
          : (starred ? '取消星標' : '加星') + ' · ' + count}
      </Button>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </div>
  )
}
export type StarFilters = Partial<Record<'term' | 'list' | 'kind' | 'language' | 'sort', string>>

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
  const query = useQuery(starOptions(subject, undefined, profileId))
  const client = useQueryClient()
  const [name, setName] = useState('')
  const { term = '', list = '', kind = '', language = '', sort = 'recent' } = filters
  const own = profileId === subject
  const [listSort, setListSort] = useState('recent')
  const listKey = [...keys(subject), 'lists']
  const catalog = useQuery({
    enabled: own,
    queryKey: listKey,
    queryFn: async () => {
      const result = await readLists({ data: { subject } })
      if (result.status !== 'ok') throw result
      return result.names
    },
  })
  const change = useMutation({
    mutationFn: async (input: { name: string; repositoryId?: string; included?: boolean }) => {
      const result = await updateList({ data: { subject, ...input } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async (_, input) => {
      if (!input.repositoryId) setName('')
      await client.invalidateQueries({ queryKey: keys(subject) })
    },
  })
  if (query.isPending) return <p role="status">載入星標…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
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
    <section aria-label="已加星的儲存庫" className="grid gap-4">
      {own && (
        <>
          <h2>Lists {catalog.data && '(' + catalog.data.length + ')'}</h2>
          {Boolean(catalog.data?.length) && (
            <div>
              <label>
                清單排序{' '}
                <NativeSelect value={listSort} onChange={(e) => setListSort(e.target.value)}>
                  <NativeSelectOption value="recent">最近建立</NativeSelectOption>
                  <NativeSelectOption value="name">名稱</NativeSelectOption>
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
              清單名稱{' '}
              <Input maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <Button
              size="sm"
              variant="default"
              type="submit"
              disabled={!name.trim() || change.isPending}
            >
              建立清單
            </Button>
          </form>
          {catalog.data?.length === 0 && <p>建立第一份清單以整理星標儲存庫。</p>}
        </>
      )}
      <h2>Stars</h2>
      <div className="flex flex-wrap gap-3">
        <label>
          搜尋星標 <Input value={term} onChange={(e) => filter('term', e.target.value)} />
        </label>
        {own && (
          <label>
            清單{' '}
            <NativeSelect value={list} onChange={(e) => filter('list', e.target.value)}>
              <NativeSelectOption value="">全部</NativeSelectOption>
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
          語言{' '}
          <NativeSelect value={language} onChange={(e) => filter('language', e.target.value)}>
            <NativeSelectOption value="">全部</NativeSelectOption>
            {[...new Set(query.data.repositories?.flatMap((r) => r.languages ?? []))]
              .sort()
              .map((lang) => (
                <NativeSelectOption key={lang}>{lang}</NativeSelectOption>
              ))}
          </NativeSelect>
        </label>
        <label>
          類型{' '}
          <NativeSelect value={kind} onChange={(e) => filter('kind', e.target.value)}>
            <NativeSelectOption value="">全部</NativeSelectOption>
            <NativeSelectOption value="active">使用中</NativeSelectOption>
            <NativeSelectOption value="archived">已封存</NativeSelectOption>
          </NativeSelect>
        </label>
        <label>
          排序{' '}
          <NativeSelect value={sort} onChange={(e) => filter('sort', e.target.value)}>
            <NativeSelectOption value="recent">最近加星</NativeSelectOption>
            <NativeSelectOption value="name">名稱</NativeSelectOption>
            <NativeSelectOption value="stars">星數</NativeSelectOption>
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
                {row.modifiedAt && '更新於 ' + new Date(row.modifiedAt).toLocaleDateString()}
              </small>
              <StarToggle
                subject={subject}
                repositoryId={row.id}
                starred={!!row.viewerStarred}
                count={row.count}
              />
              {own && !!catalog.data?.length && (
                <details>
                  <summary>加入清單</summary>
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
        <p>{query.data.repositories?.length ? '沒有符合條件的星標。' : '尚無可見的星標儲存庫。'}</p>
      )}
    </section>
  )
}
