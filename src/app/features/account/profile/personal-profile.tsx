import { referralShareUrl } from '../../../../infrastructure/integrations/line/mini-app/sharing'
import { Avatar, AvatarFallback, AvatarImage } from '@/shadcn/components/ui/avatar'
import { Input } from '@/shadcn/components/ui/input'
import { Textarea } from '@/shadcn/components/ui/textarea'
import { Button } from '@/shadcn/components/ui/button'
import { Achievements } from '../achievement/achievements'
import { failureText } from '@/app/feedback/failure-text'
import { useState, type ReactNode } from 'react'
import { useMutation } from '@tanstack/react-query'
import type { MiniAppAccount } from '../../../../contexts/iam/contracts/client'

export function PersonalProfile({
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
    mutationFn: async (name: string) => {
      const response = await fetch('/api/user/profile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'rename', name, bio: draftBio, ...draft }),
      })
      if (!response.ok) throw response
      const result: { user: { name: string } } = await response.json()
      return result.user.name
    },
    onSuccess: (name) => {
      onNameChange(name)
      setEditing(false)
    },
  })
  const pictureUrl = details?.avatarUrl || account.pictureUrl
  return (
    <section aria-label="個人資料" className="grid content-start gap-4">
      <Avatar aria-hidden="true" className="size-24 md:size-40">
        {pictureUrl && <AvatarImage src={pictureUrl} alt="" />}
        <AvatarFallback className="text-3xl">{Array.from(account.displayName)[0]}</AvatarFallback>
      </Avatar>
      <h2 className="break-words text-xl font-semibold">{account.displayName}</h2>
      <a href={referralShareUrl(account.id)}>用 LINE 推薦給好友</a>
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
            顯示名稱
            <Input
              required
              maxLength={512}
              value={name}
              disabled={save.isPending}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 w-full rounded-md border p-2"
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
              {{ company: '公司', location: '地點', avatarUrl: '公開頭像 HTTPS 網址' }[key]}
              <Input
                value={draft[key]}
                maxLength={512}
                disabled={save.isPending}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              />
            </label>
          ))}
          <div className="flex gap-3">
            <Button
              type="submit"
              disabled={save.isPending || !name.trim()}
              className="rounded-md bg-primary px-3 py-2 text-primary-foreground"
            >
              儲存
            </Button>
            <Button type="button" disabled={save.isPending} onClick={() => setEditing(false)}>
              取消
            </Button>
          </div>
          {save.isError && <p role="alert">{failureText(save.error)}</p>}
        </form>
      ) : (
        <Button
          type="button"
          className="w-fit rounded-md border px-3 py-2 text-sm"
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
          編輯個人資料
        </Button>
      )}
      <nav aria-label="追蹤關係" className="flex gap-3">
        {followLinks}
      </nav>
      {achievementsLink}
      {showAchievementSummary && <Achievements uid={account.id} compact />}
      <section aria-labelledby="profile-organizations">
        <h3 id="profile-organizations">組織</h3>
        {organizations}
      </section>
    </section>
  )
}
