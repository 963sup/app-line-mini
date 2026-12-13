import * as m from '@/app/i18n/generated/messages.js'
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
  get list() {
    return m.view()
  },
  get listBookmarks() {
    return m.view()
  },
  get publish() {
    return m.label_publish()
  },
  get unpublish() {
    return m.label_unpublish()
  },
  get bookmark() {
    return m.favorite()
  },
  get removeBookmark() {
    return m.remove_favorite()
  },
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
  if (query.isPending) return <p role="status">{m.loading_sponsor_page()}</p>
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
            <p className="text-sm text-muted-foreground">{m.sponsor_page_unavailable()}</p>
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
              {alreadySaved ? m.remove_favorite() : m.favorite()}
            </Button>
          )}
          {entry.profile && (
            <a
              className={buttonVariants()}
              href={entry.profile.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {m.go_sponsor_page()} <ExternalLink aria-hidden="true" />
            </a>
          )}
        </div>
      </li>
    )
  }
  return (
    <div className="grid min-w-0 gap-6">
      {change.isError && !edit && <p role="alert">{failureText(change.error)}</p>}
      {operation && change.isSuccess && (
        <p role="status">
          {labels[operation]}
          {m.done_zh()}
        </p>
      )}
      {(!operation || operation === 'list' || readBookmarks) && (
        <section className="grid gap-3" aria-labelledby={savedHeading}>
          <h2 id={savedHeading} className="text-lg font-semibold">
            {m.saved_sponsor_pages()}
          </h2>
          <p className="text-sm text-muted-foreground">{m.sponsorship_external_notice()}</p>
          {saved.length ? (
            <ul className="resource-list">{saved.map((entry) => linkRow(entry, true))}</ul>
          ) : (
            <p className="resource-list-empty">{m.no_saved_sponsor_pages()}</p>
          )}
        </section>
      )}
      {(!operation ||
        operation === 'list' ||
        operation === 'publish' ||
        operation === 'unpublish') && (
        <section className="grid gap-3" aria-labelledby={eligibleHeading}>
          <h2 id={eligibleHeading} className="text-lg font-semibold">
            {m.sponsor_page_accounts()}
          </h2>
          <ul className="grid gap-2">
            {owned
              .filter((entry) => operation !== 'unpublish' || entry.profile)
              .map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-center gap-3 ui-panel-spacious">
                  <Avatar>
                    <AvatarFallback>{Array.from(entry.name)[0]}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <span className="font-medium wrap-anywhere">{entry.name}</span>{' '}
                    <Badge variant="outline">{entry.kind}</Badge>
                    <p className="text-sm text-muted-foreground">
                      {entry.profile ? m.sponsor_page_published() : m.sponsor_page_unpublished()}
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
                        ? m.unpublish_sponsor_page()
                        : entry.profile
                          ? m.edit_sponsor_page()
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
            {m.find_sponsors()}
          </h2>
          <Input
            type="search"
            aria-label={m.search_sponsorship_recipients()}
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
            <p className="resource-list-empty">{m.no_matching_sponsor_pages()}</p>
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
              <DialogTitle>{m.configure_sponsor_page()}</DialogTitle>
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
                    {m.external_sponsor_url()}
                    <Input
                      name="url"
                      type="url"
                      required
                      maxLength={512}
                      defaultValue={edit.profile?.url}
                    />
                  </label>
                  <label className="grid gap-1 text-sm">
                    {m.explanation()}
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
                    {m.unpublish_sponsor_page()}
                  </Button>
                )}
                {operation !== 'unpublish' && (
                  <Button type="submit" disabled={change.isPending}>
                    {m.publish_sponsor_page()}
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
      <div role="group" aria-label={m.sponsorship_operations()} className="flex flex-wrap gap-1">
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
