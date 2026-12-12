import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '@/app/feedback/failure-text'
import type { ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import type { Issue, IssueRelation } from '../../../../contexts/repository/contracts/client'
import { run } from '../../../../routes/functions/repository/issue/manage-issue-relations.functions'
import { repositoryKeys } from '../query-keys'

function destination(value: string, repositoryId: string) {
  if (/^[1-9]\d*$/.test(value)) return { targetNumber: value, targetRepositoryId: repositoryId }
  const url = new URL(value, location.origin)
  const parts = url.pathname.split('/')
  if (
    url.origin !== location.origin ||
    parts.length !== 6 ||
    parts[1] !== 'repositories' ||
    parts[4] !== 'issues' ||
    !parts[3] ||
    !/^[1-9]\d*$/.test(parts[5])
  )
    throw new Error('請輸入同庫編號或此網站的 Issue 網址。')
  return {
    targetNumber: parts[5],
    targetRepositoryId: decodeURIComponent(parts[3]),
    targetOwnerId: decodeURIComponent(parts[2]),
  }
}
export function IssueRelations({
  issue,
  subject,
  canManage,
  renderRelation,
}: {
  issue: Issue
  subject: string
  canManage: boolean
  renderRelation: (ref: IssueRelation) => ReactNode
}) {
  const cache = useQueryClient()
  const change = useMutation({
    mutationFn: async (
      command:
        | { action: 'link' | 'unlink'; kind: IssueRelation['kind']; locator: string }
        | {
            action: 'unlink' | 'reparent'
            parentLocator?: string
            kind: IssueRelation['kind']
            targetOwnerId: string
            targetNumber: string
            targetRepositoryId: string
          },
    ) => {
      const target =
        'locator' in command ? destination(command.locator, issue.repositoryId) : command
      const parent =
        'parentLocator' in command && command.parentLocator
          ? destination(command.parentLocator, issue.repositoryId)
          : undefined
      const result = await run({
        data: {
          subject,
          repositoryId: issue.repositoryId,
          sourceId: issue.id,
          kind: command.kind,
          action: command.action,
          ...target,
          ...(parent
            ? {
                newParent: {
                  repositoryId: parent.targetRepositoryId,
                  number: parent.targetNumber,
                  ...(parent.targetOwnerId ? { ownerId: parent.targetOwnerId } : {}),
                },
              }
            : {}),
        },
      })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: repositoryKeys.issueActor(subject) }),
  })
  return (
    <section aria-label="Issue 關係" className="grid gap-2">
      <h3>工作關係</h3>
      {issue.relations?.length ? (
        <ul>
          {issue.relations.map((r) => (
            <li
              key={[r.kind, r.incoming, r.repositoryId, r.number].join('/')}
              className="flex gap-2"
            >
              {r.kind === 'blocks'
                ? r.incoming
                  ? '受阻於'
                  : '阻擋'
                : r.incoming
                  ? '父議題'
                  : '子議題'}{' '}
              {renderRelation(r)}
              {canManage && !r.incoming && r.kind === 'sub-issue' && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    change.mutate({
                      action: 'reparent',
                      kind: 'sub-issue',
                      targetOwnerId: r.ownerId,
                      targetNumber: String(r.number),
                      targetRepositoryId: r.repositoryId,
                      parentLocator: String(new FormData(event.currentTarget).get('parent')).trim(),
                    })
                  }}
                >
                  <label>
                    新父議題編號或網址
                    <Input name="parent" required />
                  </label>
                  <Button size="sm" variant="default" type="submit" disabled={change.isPending}>
                    移動子議題
                  </Button>
                </form>
              )}
              {canManage && !r.incoming && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({
                      kind: r.kind,
                      action: 'unlink',
                      targetRepositoryId: r.repositoryId,
                      targetOwnerId: r.ownerId,
                      targetNumber: String(r.number),
                    })
                  }
                >
                  解除關係
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>尚無可見工作關係。</p>
      )}
      {canManage && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            const kind = form.get('kind')
            if (kind === 'sub-issue' || kind === 'blocks')
              change.mutate({ action: 'link', kind, locator: String(form.get('target')).trim() })
          }}
        >
          <label>
            關係
            <NativeSelect name="kind">
              <NativeSelectOption value="sub-issue">拆解為子議題</NativeSelectOption>
              <NativeSelectOption value="blocks">阻擋另一個 Issue</NativeSelectOption>
            </NativeSelect>
          </label>
          <label>
            同庫編號或 Issue 網址
            <Input required name="target" />
          </label>
          <Button size="sm" variant="default" type="submit" disabled={change.isPending}>
            連結 Issue
          </Button>
        </form>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}
