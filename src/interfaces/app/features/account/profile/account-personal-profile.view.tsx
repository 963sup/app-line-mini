import { UsernameSettings } from '../username/account-username-settings.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { referralShareUrl } from '../../../../../infrastructure/integrations/line/mini-app/line-sharing.protocol'
import { Avatar, AvatarFallback, AvatarImage } from '@/interfaces/shadcn/components/ui/avatar'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { Textarea } from '@/interfaces/shadcn/components/ui/textarea'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Achievements } from '../achievement/account-achievements.view'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { useMutation } from '@tanstack/react-query'
import type { MiniAppAccount } from '../../../../../contexts/governance/contracts/iam-client.api'

/** Keeps profile editing on the shared Base Nova form controls without local visual overrides. */
export function PersonalProfile({
  renderUsername,
  account,
  onNameChange,
  bio,
  details,
  followLinks,
  achievementsLink,
  showAchievementSummary,
  organizations,
  statusEditor,
}: {
  renderUsername?: (username: string) => ReactNode
  details?: { company?: string; location?: string; avatarUrl?: string }
  bio?: string
  account: MiniAppAccount
  onNameChange: (name: string) => void
  achievementsLink: ReactNode
  showAchievementSummary: boolean
  followLinks: ReactNode
  organizations: ReactNode
  statusEditor: ReactNode
}) {
  const [editing, setEditing] = useState(false)
  const [draftBio, setDraftBio] = useState('')
  const [draft, setDraft] = useState({ company: '', location: '', avatarUrl: '' })
  const [name, setName] = useState(account.displayName)
  const save = useMutation({
    mutationFn: async (inputName: string) => {
      const response = await fetch('/api/user/profile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'rename', name: inputName, bio: draftBio, ...draft }),
      })
      if (!response.ok) throw response
      const result: { user: { name: string } } = await response.json()
      return result.user.name
    },
    onSuccess: (inputName) => {
      onNameChange(inputName)
      setEditing(false)
    },
  })
  const pictureUrl = details?.avatarUrl || account.pictureUrl
  return (
    <section aria-label={m.personal_profile()} className="grid content-start gap-4">
      <Avatar aria-hidden="true" className="size-24 md:size-40">
        {pictureUrl && <AvatarImage src={pictureUrl} alt="" />}
        <AvatarFallback className="text-3xl">{Array.from(account.displayName)[0]}</AvatarFallback>
      </Avatar>
      <h2 className="break-words text-xl font-semibold">{account.displayName}</h2>
      <UsernameSettings renderUsername={renderUsername} subject={account.id} />
      <a href={referralShareUrl(account.id)}>{m.refer_friends_line()}</a>
      {statusEditor}
      {bio && <p>{bio}</p>}
      {editing ? (
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (!save.isPending && name.trim()) save.mutate(name.trim())
          }}
        >
          <label>
            {m.display_name()}
            <Input
              required
              maxLength={512}
              value={name}
              disabled={save.isPending}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label>
            Bio
            <Textarea
              maxLength={512}
              value={draftBio}
              disabled={save.isPending}
              onChange={(event) => setDraftBio(event.target.value)}
            />
          </label>
          {(['company', 'location', 'avatarUrl'] as const).map((key) => (
            <label key={key}>
              {
                {
                  company: m.company(),
                  location: m.place(),
                  avatarUrl: m.public_avatar_https_url(),
                }[key]
              }
              <Input
                value={draft[key]}
                maxLength={512}
                disabled={save.isPending}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              />
            </label>
          ))}
          <div className="flex gap-3">
            <Button type="submit" disabled={save.isPending || !name.trim()}>
              {m.save()}
            </Button>
            <Button
              variant="outline"
              type="button"
              disabled={save.isPending}
              onClick={() => setEditing(false)}
            >
              {m.cancel()}
            </Button>
          </div>
          {save.isError && <p role="alert">{failureText(save.error)}</p>}
        </form>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="w-fit"
          disabled={bio === undefined}
          onClick={() => {
            setDraft({
              company: details?.company ?? '',
              location: details?.location ?? '',
              avatarUrl: details?.avatarUrl ?? '',
            })
            setDraftBio(bio ?? '')
            setName(account.displayName)
            save.reset()
            setEditing(true)
          }}
        >
          {m.edit_personal_profile()}
        </Button>
      )}
      <nav aria-label={m.trace_relationships()} className="flex gap-3">
        {followLinks}
      </nav>
      {achievementsLink}
      {showAchievementSummary && <Achievements uid={account.id} compact />}
      <section aria-labelledby="profile-organizations">
        <h3 id="profile-organizations">{m.organization()}</h3>
        {organizations}
      </section>
    </section>
  )
}
