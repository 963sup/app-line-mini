import { refreshFamilies } from '../../../query/query-refresh.model'
import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { useState } from 'react'
import { Badge } from '@/interfaces/shadcn/components/ui/badge'
import { Mail } from 'lucide-react'
import type { ComponentType, ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { listInvitations } from '../../../../../contexts/governance/adapters/inbound/functions/iam/invitation/read-invitations.functions'
import { manageInvitation } from '../../../../../contexts/governance/adapters/inbound/functions/iam/invitation/manage-invitation.functions'
import {
  isRepositoryRole,
  repositoryRoles,
} from '../../../../../contexts/governance/contracts/iam-client.api'
import { permitsDirectRole } from '../../../../../contexts/collaboration/contracts/repository-client.api'
import type {
  InvitationCommand,
  InvitationQuery,
  RepositoryRole,
} from '../../../../../contexts/governance/contracts/iam-client.api'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { invitationScope, summaryInvitationScope } from '../iam-query-keys.model'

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
  PersonPicker,
  renderIdentity,
  subject,
  ownerId,
  repositoryId,
  archived = false,
  view = 'invitations',
  pendingOnly = false,
  renderRepository,
  renderAcceptedTarget,
}: {
  renderIdentity?: (id: string) => ReactNode
  PersonPicker?: ComponentType<{
    subject: string
    label: string
    onSelect: (value: string) => void
    disabled: boolean
    value: string
  }>
  subject: string
  ownerId?: string
  repositoryId?: string
  archived?: boolean
  view?: 'invitations' | 'pending' | 'failed' | 'outside'
  pendingOnly?: boolean
  renderAcceptedTarget?: (ownerId: string, repositoryId?: string) => ReactNode
  renderRepository?: (ownerId: string, repositoryId: string) => ReactNode
}) {
  const client = useQueryClient()
  const [share, setShare] = useState<{ url: string; attempt: string }>()
  const [role, setRole] = useState<RepositoryRole>()
  const [uid, setUid] = useState('')
  const [acceptedAttempt, setAcceptedAttempt] = useState<string>()
  const target = ownerId ? { ownerId, ...(repositoryId && { repositoryId }) } : undefined
  const input: InvitationQuery = target ? { view: 'governance', target } : { view: 'inbox' }
  const result = useQuery({
    queryKey: [...invitationScope(subject), input],
    queryFn: () => listInvitations({ data: input }),
    refetchInterval: 15000,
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
    onSuccess: (_, command) => {
      setUid('')
      if (command.action === 'accept') setAcceptedAttempt(command.attempt)
    },
    onSettled: () => refreshFamilies(client, [invitationScope(subject)]),
  })
  if (result.isPending) return <p role="status">{m.loading_roster()}</p>
  if (result.isError) return <p role="alert">{failureText(result.error)}</p>
  if (result.data.status !== 'ok') return <p>{m.management_permission_required()}</p>
  if (view === 'outside')
    return result.data.outside.length ? (
      <ul>
        {result.data.outside.map(({ uid: itemUid, sources }) => (
          <li key={itemUid}>
            {renderIdentity?.(itemUid) ?? itemUid}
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
    pendingOnly
      ? invitation.state === 'pending' ||
        (invitation.state === 'accepted' && invitation.attempt === acceptedAttempt)
      : view === 'pending'
        ? canAccept && !!invitation.repositoryId
        : view === 'failed'
          ? invitation.state === 'failed'
          : true,
  )
  if (!target) {
    if (pendingOnly && !rows.length && !mutation.isError) return null
    return (
      <section className="grid min-w-0 gap-3" aria-label={m.received_invitations()}>
        <h2 className="font-semibold">{m.received_invitations()}</h2>
        {rows.length ? (
          <ul className="resource-list">
            {rows.map(({ id, invitation: i, canAccept, targetName }) => (
              <li
                key={id}
                className="resource-list-row grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"
              >
                <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 gap-y-1">
                  <Mail className="mt-0.5 size-4 text-muted-foreground" aria-hidden="true" />
                  <div className="grid min-w-0 gap-1">
                    <p className="font-medium wrap-anywhere">
                      {i.repositoryId
                        ? m.repository_access_invitation()
                        : i.ownerId.startsWith('organization:')
                          ? m.tool_organization_invitations()
                          : m.tool_enterprise_invitations()}
                    </p>
                    <p className="text-sm wrap-anywhere">
                      {targetName ?? i.repositoryId ?? i.ownerId}
                    </p>
                    <p className="text-xs text-muted-foreground wrap-anywhere">
                      {m.invitation_from({ inviter: i.inviter })} · {i.ownerId}
                      {targetName && i.repositoryId ? ' / ' + i.repositoryId : ''}
                    </p>
                    {i.repositoryId && (
                      <p className="text-xs text-muted-foreground">
                        {m.invitation_permission()}: {i.role ?? m.summary_view()}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant="outline">{labels[i.state]}</Badge>
                      {i.state === 'pending' ? (
                        <span>
                          {m.expires_at_label()}{' '}
                          <time dateTime={new Date(i.expiresAt).toISOString()}>
                            {formatDateTime(i.expiresAt)}
                          </time>
                        </span>
                      ) : (
                        <time dateTime={new Date(i.updatedAt).toISOString()}>
                          {formatDateTime(i.updatedAt)}
                        </time>
                      )}
                    </div>
                    {i.state === 'pending' && !canAccept && (
                      <p className="text-xs text-muted-foreground">{m.invitation_unavailable()}</p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {i.state === 'pending' && canAccept && (
                    <Button
                      disabled={mutation.isPending}
                      onClick={() => mutation.mutate({ action: 'accept', id, attempt: i.attempt })}
                    >
                      {m.accept_invitation()}
                    </Button>
                  )}
                  {i.state === 'accepted' && renderAcceptedTarget?.(i.ownerId, i.repositoryId)}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">{m.no_invitations()}</p>
        )}
        {mutation.isError && <p role="alert">{failureText(mutation.error)}</p>}
      </section>
    )
  }
  return (
    <section aria-label={ownerId ? m.invitation_management() : m.received_invitations()}>
      <h3>{ownerId ? m.invitation_management() : m.received_invitations()}</h3>
      {!archived && view === 'invitations' && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (!uid) return
            mutation.mutate({
              action: 'send',
              target,
              uid: uid.trim(),
              ...(repositoryId && role && { role }),
              attempt: crypto.randomUUID(),
            })
          }}
        >
          {PersonPicker && (
            <PersonPicker
              subject={subject}
              label={m.find_invitee()}
              onSelect={setUid}
              disabled={mutation.isPending}
              value={uid}
            />
          )}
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
                {repositoryRoles
                  .filter((candidate) =>
                    permitsDirectRole(ownerId?.startsWith('organization:') === true, candidate),
                  )
                  .map((value) => (
                    <NativeSelectOption key={value} value={value}>
                      {value}
                    </NativeSelectOption>
                  ))}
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
            {m.create_summary_invitation_link()}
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
          {rows.map(({ id, invitation: i }) => (
            <li key={id}>
              {i.uid ? (renderIdentity?.(i.uid) ?? i.uid) : i.viaLink && m.share_link()} ·{' '}
              {i.ownerId}
              {i.repositoryId && ' / ' + i.repositoryId} · {labels[i.state]} ·{' '}
              {i.repositoryId && (i.role ?? m.summary_view())}
              <time dateTime={new Date(i.updatedAt).toISOString()}>
                {formatDateTime(i.updatedAt)}
              </time>
              {i.reason && (
                <span>
                  {' '}
                  ·{' '}
                  {i.reason === 'recipient-unregistered'
                    ? m.invitee_not_registered()
                    : m.grant_eligibility_resource_changed()}
                </span>
              )}
              {i.state === 'pending' && target.ownerId === i.ownerId && (
                <Button
                  variant="outline"
                  disabled={mutation.isPending}
                  onClick={() =>
                    mutation.mutate({
                      action: 'revoke',
                      id,
                      attempt: i.attempt,
                    })
                  }
                >
                  {m.revoke_invitation()}
                </Button>
              )}
              {!archived && !i.viaLink && target.ownerId === i.ownerId && i.state !== 'pending' && (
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

export function RepositorySummaryInvitation({
  token,
  subject,
  renderRepository,
}: {
  token: string
  subject: string
  renderRepository: (ownerId: string, repositoryId: string) => ReactNode
}) {
  const preview = useQuery({
    queryKey: [...summaryInvitationScope(subject), token],
    queryFn: () => manageInvitation({ data: { action: 'preview-link', token } }),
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
    <section className="ui-panel-spacious grid gap-3 min-w-0">
      <h1>{m.repository_access_invitation()}</h1>
      <p>
        {result.ownerId} / {('name' in result && result.name) || result.repositoryId}
        {m.summary_access_suffix()}
      </p>
      {'accepted' in result && result.accepted ? (
        renderRepository(result.ownerId, result.repositoryId)
      ) : (
        <>
          <p>
            {m.expires_at_label()}
            {result.expiresAt && formatDateTime(result.expiresAt)}
          </p>
          <Button disabled={accept.isPending} onClick={() => accept.mutate()}>
            {m.accept_invitation()}
          </Button>
        </>
      )}
    </section>
  )
}
