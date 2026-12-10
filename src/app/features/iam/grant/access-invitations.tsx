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
  pending: '待接受',
  accepted: '已接受',
  revoked: '已撤銷',
  expired: '已過期',
  failed: '失敗',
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
  if (result.isPending) return <p role="status">載入名冊中…</p>
  if (result.isError) return <p role="alert">{failureText(result.error)}</p>
  if (result.data.status !== 'ok') return <p>需要相應的管理權限。</p>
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
      <p>尚無外部協作者。</p>
    )
  const rows = result.data.rows.filter(({ invitation, canAccept }) =>
    view === 'pending'
      ? canAccept && !!invitation.repositoryId
      : view === 'failed'
        ? invitation.state === 'failed'
        : true,
  )
  return (
    <section aria-label={ownerId ? '邀請管理' : '收到的邀請'}>
      <h3>{ownerId ? '邀請管理' : '收到的邀請'}</h3>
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
            受邀者 UID
            <Input required value={uid} onChange={(e) => setUid(e.target.value)} />
          </label>
          {repositoryId && (
            <label>
              邀請權限
              <NativeSelect
                value={role ?? 'summary'}
                onChange={(e) =>
                  setRole(isRepositoryRole(e.target.value) ? e.target.value : undefined)
                }
              >
                <NativeSelectOption value="summary">摘要讀取</NativeSelectOption>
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
            送出邀請
          </Button>
        </form>
      )}
      {ownerId && repositoryId && !archived && view === 'invitations' && (
        <div>
          <p>任何取得連結並登入的人可接受一次，取得此儲存庫的摘要讀權。連結七天後到期。</p>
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
            建立協作者邀請連結
          </Button>
          {share && (
            <label>
              複製邀請連結
              <Input readOnly value={share.url} onFocus={(e) => e.currentTarget.select()} />
            </label>
          )}
        </div>
      )}
      {rows.length ? (
        <ul>
          {rows.map(({ id, invitation: i, canAccept }) => (
            <li key={id}>
              {i.uid || (i.viaLink && '分享連結')} · {i.ownerId}
              {i.repositoryId && ' / ' + i.repositoryId} · {labels[i.state]} ·{' '}
              {i.repositoryId && (i.role ?? '摘要讀取')}
              <time dateTime={new Date(i.updatedAt).toISOString()}>
                {new Date(i.updatedAt).toLocaleString()}
              </time>
              {!target &&
                i.state === 'accepted' &&
                renderAcceptedTarget?.(i.ownerId, i.repositoryId)}
              {i.reason && (
                <span>
                  {' '}
                  ·{' '}
                  {i.reason === 'recipient-unregistered'
                    ? '找不到已註冊的受邀者'
                    : '授予資格或資源已變更'}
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
                  {target ? '撤銷邀請' : '接受邀請'}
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
                    重新邀請
                  </Button>
                )}
            </li>
          ))}
        </ul>
      ) : (
        <p>尚無邀請。</p>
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
  if (preview.isPending) return <p>正在讀取邀請…</p>
  const result = accept.data ?? preview.data
  if (accept.isError || preview.isError) return <p role="alert">無法讀取邀請，請重新整理後再試。</p>
  if (
    !result ||
    result.status !== 'ok' ||
    !('repositoryId' in result) ||
    !result.repositoryId ||
    !result.ownerId
  )
    return <p>邀請無法使用，請向管理者索取新的連結。</p>
  return (
    <section>
      <h1>儲存庫協作者邀請</h1>
      <p>
        {result.ownerId} / {('name' in result && result.name) || result.repositoryId} · 讀取權限
      </p>
      {'accepted' in result && result.accepted ? (
        renderRepository(result.ownerId, result.repositoryId)
      ) : (
        <>
          <p>有效期限：{result.expiresAt && new Date(result.expiresAt).toLocaleString()}</p>
          <Button variant="outline" disabled={accept.isPending} onClick={() => accept.mutate()}>
            接受協作者邀請
          </Button>
        </>
      )}
    </section>
  )
}
