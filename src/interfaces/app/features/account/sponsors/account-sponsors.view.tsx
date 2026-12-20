import { refreshFamilies } from '../../../query/query-refresh.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useId, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, Heart } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/interfaces/shadcn/components/ui/avatar'
import { Badge } from '@/interfaces/shadcn/components/ui/badge'
import { Button, buttonVariants } from '@/interfaces/shadcn/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/interfaces/shadcn/components/ui/dialog'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { Textarea } from '@/interfaces/shadcn/components/ui/textarea'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type {
  SponsorAccount,
  SponsorCommand,
} from '../../../../../contexts/engagement/contracts/social-sponsors-input.schema'
import { run } from '../../../../../contexts/engagement/adapters/inbound/functions/iam/sponsors/sponsors.functions'

type SponsorChange = Exclude<SponsorCommand, { action: 'list' | 'listBookmarks' }>
export function Sponsors({ subject }: { subject: string }) {
  const id = useId()
  const savedHeading = id + '-saved-sponsors'
  const eligibleHeading = id + '-eligible-sponsors'
  const discoveryHeading = id + '-find-sponsors'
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
    mutationFn: async (data: SponsorChange) => {
      const result = await run({ data })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async () => {
      await refreshFamilies(cache, [queryKey])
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
              change.mutate({
                action: alreadySaved ? 'removeBookmark' : 'bookmark',
                subject,
                accountId: entry.id,
              })
            }
          >
            {alreadySaved ? m.remove_favorite() : m.favorite()}
          </Button>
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
      <section className="grid gap-3" aria-labelledby={eligibleHeading}>
        <h2 id={eligibleHeading} className="text-lg font-semibold">
          {m.sponsor_page_accounts()}
        </h2>
        <ul className="grid gap-2">
          {owned.map((entry) => (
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
              <Button
                onClick={() => {
                  change.reset()
                  setEdit(entry)
                }}
              >
                <Heart aria-hidden="true" />
                {entry.profile ? m.edit_sponsor_page() : 'Get sponsored'}
              </Button>
            </li>
          ))}
        </ul>
      </section>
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
                saved.some(({ id: candidateId }) => candidateId === entry.id),
              ),
            )}
          </ul>
        ) : (
          <p className="resource-list-empty">{m.no_matching_sponsor_pages()}</p>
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
                  url: formText(values.get('url')),
                  description: formText(values.get('description')),
                })
              }}
            >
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
                    {m.unpublish_sponsor_page()}
                  </Button>
                )}
                <Button type="submit" disabled={change.isPending}>
                  {m.publish_sponsor_page()}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
