import { useId, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Heart } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/shadcn/components/ui/avatar'
import { Badge } from '@/shadcn/components/ui/badge'
import { Button, buttonVariants } from '@/shadcn/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shadcn/components/ui/dialog'
import { Input } from '@/shadcn/components/ui/input'
import { Textarea } from '@/shadcn/components/ui/textarea'
import { failureText } from '@/app/feedback/failure-text'
import type {
  SponsorAccount,
  SponsorCommand,
} from '../../../../contexts/account/contracts/operations/sponsors/sponsors.input'
import { run } from '../../../../routes/functions/account/sponsors/sponsors.functions'
import { contract } from '../../../../contexts/account/contracts/operations/sponsors/sponsors.contract'

type SponsorAction = SponsorCommand['action']
type SponsorChange = Exclude<SponsorCommand, { action: 'list' | 'listBookmarks' }>
const labels = {
  list: '查閱',
  listBookmarks: '查閱',
  publish: '刊登',
  unpublish: '下架',
  bookmark: '收藏',
  removeBookmark: '移除收藏',
} satisfies Record<SponsorAction, string>

export function Sponsors({ subject, operation }: { subject: string; operation?: SponsorAction }) {
  const id = useId()
  const savedHeading = id + '-saved-sponsors'
  const eligibleHeading = id + '-eligible-sponsors'
  const discoveryHeading = id + '-find-sponsors'
  const queryKey = ['account.sponsors', subject] as const
  const cache = useQueryClient()
  const [search, setSearch] = useState('')
  const [edit, setEdit] = useState<SponsorAccount | null>(null)
  const readBookmarks = operation === 'listBookmarks' || operation === 'removeBookmark'
  const query = useQuery({
    queryKey: readBookmarks ? [...queryKey, 'bookmarks'] : queryKey,
    queryFn: async () => {
      if (readBookmarks) {
        const result = await run({ data: { action: 'listBookmarks' } })
        if (result.status !== 'ok' || !('bookmarks' in result)) throw result
        return { owned: [], published: [], saved: result.bookmarks }
      }
      const result = await run({ data: { action: 'list' } })
      if (result.status !== 'ok' || !('owned' in result)) throw result
      return result
    },
  })
  const change = useMutation({
    mutationFn: async (data: SponsorChange) => {
      const result = await run({ data })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey })
      setEdit(null)
    },
  })
  if (query.isPending) return <p role="status">載入贊助頁…</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const { owned, published, saved } = query.data
  const needle = search.trim().toLowerCase()
  const entries = published.filter(({ name, profile }) =>
    (name + ' ' + profile?.description).toLowerCase().includes(needle),
  )
  function linkRow(entry: SponsorAccount, alreadySaved: boolean) {
    return (
      <li
        key={entry.id}
        className="resource-list-row flex flex-wrap items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <span className="font-medium wrap-anywhere">{entry.name}</span>
          {readBookmarks && !entry.profile && (
            <p className="text-sm text-muted-foreground">贊助頁已下架或無法使用</p>
          )}
          {entry.profile?.description && (
            <p className="wrap-anywhere text-sm text-muted-foreground">
              {entry.profile.description}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {(!operation || operation === (alreadySaved ? 'removeBookmark' : 'bookmark')) && (
            <Button
              variant="outline"
              disabled={change.isPending}
              onClick={() =>
                change.mutate({
                  action: alreadySaved ? 'removeBookmark' : 'bookmark',
                  subject,
                  accountId: entry.id,
                })
              }
            >
              {alreadySaved ? '移除收藏' : '收藏'}
            </Button>
          )}
          {entry.profile && (
            <a
              className={buttonVariants()}
              href={entry.profile.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              前往贊助頁 <ExternalLink aria-hidden="true" />
            </a>
          )}
        </div>
      </li>
    )
  }
  return (
    <div className="grid min-w-0 gap-6">
      {change.isError && !edit && <p role="alert">{failureText(change.error)}</p>}
      {operation && change.isSuccess && <p role="status">{labels[operation]}完成</p>}
      {(!operation || operation === 'list' || readBookmarks) && (
        <section className="grid gap-3" aria-labelledby={savedHeading}>
          <h2 id={savedHeading} className="text-lg font-semibold">
            已收藏的贊助頁
          </h2>
          <p className="text-sm text-muted-foreground">贊助由外部網站處理，這裡只管理連結。</p>
          {saved.length ? (
            <ul className="resource-list">{saved.map((entry) => linkRow(entry, true))}</ul>
          ) : (
            <p className="resource-list-empty">目前沒有收藏的贊助頁。</p>
          )}
        </section>
      )}
      {(!operation ||
        operation === 'list' ||
        operation === 'publish' ||
        operation === 'unpublish') && (
        <section className="grid gap-3" aria-labelledby={eligibleHeading}>
          <h2 id={eligibleHeading} className="text-lg font-semibold">
            可設定贊助頁的帳戶
          </h2>
          <ul className="grid gap-2">
            {owned
              .filter((entry) => operation !== 'unpublish' || entry.profile)
              .map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border p-4"
                >
                  <Avatar>
                    <AvatarFallback>{Array.from(entry.name)[0]}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <span className="font-medium wrap-anywhere">{entry.name}</span>{' '}
                    <Badge variant="outline">{entry.kind}</Badge>
                    <p className="text-sm text-muted-foreground">
                      {entry.profile ? '已刊登贊助頁' : '尚未刊登贊助頁'}
                    </p>
                  </div>
                  {operation !== 'list' && (
                    <Button
                      onClick={() => {
                        change.reset()
                        setEdit(entry)
                      }}
                    >
                      <Heart aria-hidden="true" />
                      {operation === 'unpublish'
                        ? '下架贊助頁'
                        : entry.profile
                          ? '編輯贊助頁'
                          : 'Get sponsored'}
                    </Button>
                  )}
                </li>
              ))}
          </ul>
        </section>
      )}
      {(!operation || operation === 'list' || operation === 'bookmark') && (
        <section className="grid gap-3" aria-labelledby={discoveryHeading}>
          <h2 id={discoveryHeading} className="text-lg font-semibold">
            尋找贊助對象
          </h2>
          <Input
            type="search"
            aria-label="搜尋贊助對象"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {entries.length ? (
            <ul className="resource-list">
              {entries.map((entry) =>
                linkRow(
                  entry,
                  saved.some(({ id }) => id === entry.id),
                ),
              )}
            </ul>
          ) : (
            <p className="resource-list-empty">沒有符合條件的贊助頁。</p>
          )}
        </section>
      )}
      <Dialog
        open={edit !== null}
        onOpenChange={(open) => {
          if (!open && !change.isPending) setEdit(null)
        }}
      >
        {edit && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>設定贊助頁</DialogTitle>
              <DialogDescription>{edit.name}</DialogDescription>
            </DialogHeader>
            <form
              className="grid gap-3"
              onSubmit={(event) => {
                event.preventDefault()
                const values = new FormData(event.currentTarget)
                change.mutate({
                  action: 'publish',
                  subject,
                  organizationId: edit.kind === 'Organization' ? edit.id : undefined,
                  url: String(values.get('url') ?? ''),
                  description: String(values.get('description') ?? ''),
                })
              }}
            >
              {operation !== 'unpublish' && (
                <>
                  <label className="grid gap-1 text-sm">
                    外部贊助網址
                    <Input
                      name="url"
                      type="url"
                      required
                      maxLength={512}
                      defaultValue={edit.profile?.url}
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    說明
                    <Textarea
                      name="description"
                      maxLength={240}
                      defaultValue={edit.profile?.description}
                    />
                  </label>
                </>
              )}
              {change.isError && <p role="alert">{failureText(change.error)}</p>}
              <DialogFooter>
                {edit.profile && operation !== 'publish' && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={change.isPending}
                    onClick={() =>
                      change.mutate({
                        action: 'unpublish',
                        subject,
                        organizationId: edit.kind === 'Organization' ? edit.id : undefined,
                      })
                    }
                  >
                    下架贊助頁
                  </Button>
                )}
                {operation !== 'unpublish' && (
                  <Button type="submit" disabled={change.isPending}>
                    刊登贊助頁
                  </Button>
                )}
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}

/** Uses the same source views and transactions as the Sponsors page. */
export function SponsorOperations({
  subject,
  resource,
}: {
  subject: string
  resource: 'page' | 'bookmark'
}) {
  const [selected, setSelected] = useState<SponsorAction>()
  const actions =
    resource === 'page'
      ? (['list', 'publish', 'unpublish'] as const)
      : (['listBookmarks', 'bookmark', 'removeBookmark'] as const)
  return (
    <div className="grid gap-3">
      <div role="group" aria-label="贊助操作" className="flex flex-wrap gap-1">
        {actions.map((action) => (
          <Button
            key={action}
            variant="outline"
            aria-pressed={selected === action}
            data-operation-id={contract.actions[action].operationId}
            onClick={() => setSelected(action)}
          >
            {labels[action]}
          </Button>
        ))}
      </div>
      {selected && <Sponsors key={selected} subject={subject} operation={selected} />}
    </div>
  )
}
