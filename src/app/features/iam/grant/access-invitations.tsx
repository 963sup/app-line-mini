import { formatDateTime } from '@/app/i18n/formatting'
import * as m from '@/app/i18n/generated/messages.js'
import { Input } from '@/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Button } from '@/shadcn/components/ui/button'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  listInvitations,
  manageInvitation,
} from '../../../../routes/functions/access/access-invitations.functions'
import {
  repositoryRoles,
  isRepositoryRole,
  type RepositoryRole,
} from '../../../../contexts/iam/contracts/client'
import type { InvitationCommand, InvitationQuery } from '../../../../contexts/iam/contracts/client'
import { failureText } from '@/app/feedback/failure-text'
import { invitationScope } from '../query-keys'
const labels = {
  get pending() {
    return m.label_pending_acceptance()
  },
  get accepted() {
    return m.label_accepted()
  },
  get revoked() {
    return m.label_revoked()
  },
  get expired() {
    return m.label_expired()
  },
  get failed() {
    return m.label_failed()
  },
}
export function AccessInvitations({
  subject,
  ownerId,
  repositoryId,
  archived = false,
  view = 'invitations',
  renderRepository,
  renderAcceptedTarget,
}: {
  subject: string
  ownerId?: string
  repositoryId?: string
  archived?: boolean
  view?: 'invitations' | 'pending' | 'failed' | 'outside'
  renderAcceptedTarget?: (ownerId: string, repositoryId?: string) => ReactNode
  renderRepository?: (ownerId: string, repositoryId: string) => ReactNode
}) {
  const client = useQueryClient()
  const [share, setShare] = useState<{ url: string; attempt: string }>()
  const [role, setRole] = useState<RepositoryRole>()
  const [uid, setUid] = useState('')
  const target = ownerId ? { ownerId, ...(repositoryId && { repositoryId }) } : undefined
  const input: InvitationQuery = target ? { view: 'governance', target } : { view: 'inbox' }
  const result = useQuery({
    queryKey: [...invitationScope(subject), input],
    queryFn: () => listInvitations({ data: input }),
    refetchInterval: 15000,
    gcTime: 0,
  })
  const mutation = useMutation({
    mutationFn: async (command: InvitationCommand) => {
      const res = await manageInvitation({ data: command })
      if (res.status === 'ok' && command.action === 'create-link') {
        const url = new URL('/notifications', window.location.origin)
        url.hash = 'invite=' + command.token
        setShare({ url: url.href, attempt: command.attempt })
      }
      if (res.status === 'ok' && command.action === 'revoke' && share?.attempt === command.attempt)
        setShare(undefined)
      if (res.status !== 'ok')
        throw Error(res.status === 'conflict' ? '邀請狀態已改變。' : '沒有執行權限。')
    },
    onSuccess: () => setUid(''),
    onSettled: () => client.invalidateQueries({ queryKey: invitationScope(subject) }),
  })
  if (result.isPending) return <p role="status">{m.loading_roster()}</p>
  if (result.isError) return <p role="alert">{failureText(result.error)}</p>
  if (result.data.status !== 'ok') return <p>{m.management_permission_required()}</p>
  if (view === 'outside')
    return result.data.outside.length ? (
      <ul>
        {result.data.outside.map(({ uid, sources }) => (
          <li key={uid}>
            {uid}
            <ul>
              {sources.map((source) => (
                <li key={source.repositoryId}>
                  {source.canManage && renderRepository
                    ? renderRepository(source.ownerId, source.repositoryId)
                    : source.repositoryId}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    ) : (
      <p>{m.no_outside_collaborators()}</p>
    )
  const rows = result.data.rows.filter(({ invitation, canAccept }) =>
    view === 'pending'
      ? canAccept && !!invitation.repositoryId
      : view === 'failed'
        ? invitation.state === 'failed'
        : true,
  )
  return (
    <section aria-label={ownerId ? m.invitation_management() : m.received_invitations()}>
      <h3>{ownerId ? m.invitation_management() : m.received_invitations()}</h3>
      {target && !archived && view === 'invitations' && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            mutation.mutate({
              action: 'send',
              target,
              uid: uid.trim(),
              ...(repositoryId && role && { role }),
              attempt: crypto.randomUUID(),
            })
          }}
        >
          <label>
            {m.invitee_uid()}
            <Input required value={uid} onChange={(e) => setUid(e.target.value)} />
          </label>
          {repositoryId && (
            <label>
              {m.invitation_permission()}
              <NativeSelect
                value={role ?? 'summary'}
                onChange={(e) =>
                  setRole(isRepositoryRole(e.target.value) ? e.target.value : undefined)
                }
              >
                <NativeSelectOption value="summary">{m.summary_view()}</NativeSelectOption>
                {(ownerId?.startsWith('organization:') ? repositoryRoles : ['write']).map(
                  (value) => (
                    <NativeSelectOption key={value} value={value}>
                      {value}
                    </NativeSelectOption>
                  ),
                )}
              </NativeSelect>
            </label>
          )}
          <Button type="submit" disabled={!uid.trim() || mutation.isPending}>
            {m.send_invitation()}
          </Button>
        </form>
      )}
      {ownerId && repositoryId && !archived && view === 'invitations' && (
        <div>
          <p>{m.invitation_link_description()}</p>
          <Button
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => {
              const bytes = crypto.getRandomValues(new Uint8Array(32))
              const token = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
              mutation.mutate({
                action: 'create-link',
                target: { ownerId, repositoryId },
                attempt: crypto.randomUUID(),
                token,
              })
            }}
          >
            {m.create_collaborator_invitation_link()}
          </Button>
          {share && (
            <label>
              {m.copy_invitation_link()}
              <Input readOnly value={share.url} onFocus={(e) => e.currentTarget.select()} />
            </label>
          )}
        </div>
      )}
      {rows.length ? (
        <ul>
          {rows.map(({ id, invitation: i, canAccept }) => (
            <li key={id}>
              {i.uid || (i.viaLink && m.share_link())} · {i.ownerId}
              {i.repositoryId && ' / ' + i.repositoryId} · {labels[i.state]} ·{' '}
              {i.repositoryId && (i.role ?? m.summary_view())}
              <time dateTime={new Date(i.updatedAt).toISOString()}>
                {formatDateTime(i.updatedAt)}
              </time>
              {!target &&
                i.state === 'accepted' &&
                renderAcceptedTarget?.(i.ownerId, i.repositoryId)}
              {i.reason && (
                <span>
                  {' '}
                  ·{' '}
                  {i.reason === 'recipient-unregistered'
                    ? m.invitee_not_registered()
                    : m.grant_eligibility_resource_changed()}
                </span>
              )}
              {i.state === 'pending' && (target ? target.ownerId === i.ownerId : canAccept) && (
                <Button
                  variant="outline"
                  disabled={mutation.isPending}
                  onClick={() =>
                    mutation.mutate({
                      action: target ? 'revoke' : 'accept',
                      id,
                      attempt: i.attempt,
                    })
                  }
                >
                  {target ? m.revoke_invitation() : m.accept_invitation()}
                </Button>
              )}
              {target &&
                !archived &&
                !i.viaLink &&
                target.ownerId === i.ownerId &&
                i.state !== 'pending' && (
                  <Button
                    variant="outline"
                    disabled={mutation.isPending}
                    onClick={() =>
                      mutation.mutate({
                        action: 'send',
                        ...(i.role && { role: i.role }),
                        uid: i.uid,
                        attempt: crypto.randomUUID(),
                        previous: i.attempt,
                        target: {
                          ownerId: i.ownerId,
                          ...(i.repositoryId && { repositoryId: i.repositoryId }),
                        },
                      })
                    }
                  >
                    {m.invite_again()}
                  </Button>
                )}
            </li>
          ))}
        </ul>
      ) : (
        <p>{m.no_invitations()}</p>
      )}
      {mutation.isError && <p role="alert">{failureText(mutation.error)}</p>}
    </section>
  )
}

export function CollaboratorInvitation({
  token,
  subject,
  renderRepository,
}: {
  token: string
  subject: string
  renderRepository: (ownerId: string, repositoryId: string) => ReactNode
}) {
  const preview = useQuery({
    queryKey: ['collaborator-invitation', subject, token],
    queryFn: () => manageInvitation({ data: { action: 'preview-link', token } }),
    gcTime: 0,
    retry: false,
  })
  const accept = useMutation({
    mutationFn: () => manageInvitation({ data: { action: 'redeem-link', token } }),
  })
  if (preview.isPending) return <p>{m.loading_invitation()}</p>
  const result = accept.data ?? preview.data
  if (accept.isError || preview.isError) return <p role="alert">{m.invitation_read_error()}</p>
  if (
    !result ||
    result.status !== 'ok' ||
    !('repositoryId' in result) ||
    !result.repositoryId ||
    !result.ownerId
  )
    return <p>{m.invitation_unavailable()}</p>
  return (
    <section>
      <h1>{m.repository_collaborator_invitation()}</h1>
      <p>
        {result.ownerId} / {('name' in result && result.name) || result.repositoryId}
        {m.read_permission_suffix()}
      </p>
      {'accepted' in result && result.accepted ? (
        renderRepository(result.ownerId, result.repositoryId)
      ) : (
        <>
          <p>
            {m.expires_at_label()}
            {result.expiresAt && formatDateTime(result.expiresAt)}
          </p>
          <Button variant="outline" disabled={accept.isPending} onClick={() => accept.mutate()}>
            {m.accept_collaborator_invitation()}
          </Button>
        </>
      )}
    </section>
  )
}
