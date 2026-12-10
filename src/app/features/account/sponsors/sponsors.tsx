import { useState } from 'react'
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

export function Sponsors({ subject }: { subject: string }) {
  const queryKey = ['account.sponsors', subject] as const
  const cache = useQueryClient()
  const [search, setSearch] = useState('')
  const [edit, setEdit] = useState<SponsorAccount | null>(null)
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const result = await run({ data: { action: 'list' } })
      if (result.status !== 'ok' || !('owned' in result)) throw result
      return result
    },
  })
  const change = useMutation({
    mutationFn: async (data: Exclude<SponsorCommand, { action: 'list' }>) => {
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
          {entry.profile?.description && (
            <p className="wrap-anywhere text-sm text-muted-foreground">
              {entry.profile.description}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={change.isPending}
            onClick={() =>
              change.mutate({ action: 'save', subject, accountId: entry.id, saved: !alreadySaved })
            }
          >
            {alreadySaved ? '移除收藏' : '收藏'}
          </Button>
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
      <section className="grid gap-3" aria-labelledby="saved-sponsors">
        <h2 id="saved-sponsors" className="text-lg font-semibold">
          已收藏的贊助頁
        </h2>
        <p className="text-sm text-muted-foreground">贊助由外部網站處理，這裡只管理連結。</p>
        {saved.length ? (
          <ul className="resource-list">{saved.map((entry) => linkRow(entry, true))}</ul>
        ) : (
          <p className="resource-list-empty">目前沒有收藏的贊助頁。</p>
        )}
      </section>
      <section className="grid gap-3" aria-labelledby="eligible-sponsors">
        <h2 id="eligible-sponsors" className="text-lg font-semibold">
          可設定贊助頁的帳戶
        </h2>
        <ul className="grid gap-2">
          {owned.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center gap-3 rounded-lg border p-4">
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
              <Button
                onClick={() => {
                  change.reset()
                  setEdit(entry)
                }}
              >
                <Heart aria-hidden="true" />
                {entry.profile ? '編輯贊助頁' : 'Get sponsored'}
              </Button>
            </li>
          ))}
        </ul>
      </section>
      <section className="grid gap-3" aria-labelledby="find-sponsors">
        <h2 id="find-sponsors" className="text-lg font-semibold">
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
              {change.isError && <p role="alert">{failureText(change.error)}</p>}
              <DialogFooter>
                {edit.profile && (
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
                <Button type="submit" disabled={change.isPending}>
                  刊登贊助頁
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
