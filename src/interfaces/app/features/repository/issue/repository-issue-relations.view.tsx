import { useRepository } from '../repository-use-repository.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import {
  parseResourceNumber,
  parseWorkReference,
} from '../../../../../contexts/collaboration/contracts/repository-client.api'
import type {
  Issue,
  IssueRelation,
} from '../../../../../contexts/collaboration/contracts/repository-client.api'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/issue/manage-issue-relations.functions'
import { refreshIssueRelations } from './repository-refresh-issue.model'

async function destination(value: string, repositoryId: string, subject: string) {
  if (parseResourceNumber(value) !== undefined)
    return { targetNumber: value, targetRepositoryId: repositoryId }
  const ref = parseWorkReference(value)
  if (ref && !ref.owner)
    return { targetNumber: String(ref.number), targetRepositoryId: repositoryId }
  const url = new URL(
    ref ? '/' + ref.owner + '/' + ref.repo + '/issues/' + ref.number : value,
    location.origin,
  )
  const parts = url.pathname.split('/')
  if (
    url.origin === location.origin &&
    parts.length === 5 &&
    parts[3] === 'issues' &&
    parseResourceNumber(parts[4]) !== undefined
  ) {
    const { run: resolve } =
      await import('../../../../../contexts/governance/adapters/inbound/functions/iam/slugs/slugs.functions')
    const address = await resolve({
      data: {
        action: 'resolve',
        subject,
        collection: 'Repository',
        username: decodeURIComponent(parts[1]),
        slug: decodeURIComponent(parts[2]),
      },
    })
    if (address.status !== 'ok') throw new Error(m.validation_issue_url())
    return {
      targetNumber: parts[4],
      targetRepositoryId: address.id,
      targetOwnerId: address.ownerId,
    }
  }
  if (
    url.origin !== location.origin ||
    parts.length !== 6 ||
    parts[1] !== 'repositories' ||
    parts[4] !== 'issues' ||
    !parts[3] ||
    parseResourceNumber(parts[5]) === undefined
  )
    throw new Error(m.validation_issue_url())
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
  const change = useRepository().useCommand('issue.relations', {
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
        'locator' in command
          ? await destination(command.locator, issue.repositoryId, subject)
          : command
      const parent =
        'parentLocator' in command && command.parentLocator
          ? await destination(command.parentLocator, issue.repositoryId, subject)
          : undefined
      const ids = [
        issue.repositoryId,
        target.targetRepositoryId,
        ...(parent ? [parent.targetRepositoryId] : []),
      ]
      try {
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
      } finally {
        await refreshIssueRelations(cache, subject, ids, command.kind)
      }
    },
  })
  return (
    <section aria-label={m.issue_relationships()} className="grid gap-2">
      <h3>{m.work_relationships()}</h3>
      {issue.relations?.length ? (
        <ul>
          {issue.relations.map((r) => (
            <li
              key={[r.kind, r.incoming, r.repositoryId, r.number].join('/')}
              className="flex gap-2"
            >
              {r.kind === 'blocks'
                ? r.incoming
                  ? m.blocked_by()
                  : m.blocks()
                : r.incoming
                  ? m.parent_issue()
                  : m.sub_issue()}{' '}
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
                      parentLocator: formText(
                        new FormData(event.currentTarget).get('parent'),
                      ).trim(),
                    })
                  }}
                >
                  <label>
                    {m.new_parent_issue_reference()}
                    <Input name="parent" required />
                  </label>
                  <Button size="sm" variant="default" type="submit" disabled={change.isPending}>
                    {m.move_sub_issue()}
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
                  {m.remove_relationship()}
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>{m.no_visible_work_relationships()}</p>
      )}
      {canManage && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            const kind = form.get('kind')
            if (kind === 'sub-issue' || kind === 'blocks')
              change.mutate({ action: 'link', kind, locator: formText(form.get('target')).trim() })
          }}
        >
          <label>
            {m.relationship()}
            <NativeSelect name="kind">
              <NativeSelectOption value="sub-issue">{m.decompose_sub_issue()}</NativeSelectOption>
              <NativeSelectOption value="blocks">{m.block_another_issue()}</NativeSelectOption>
            </NativeSelect>
          </label>
          <label>
            {m.same_repo_issue_reference()}
            <Input required name="target" />
          </label>
          <Button size="sm" variant="default" type="submit" disabled={change.isPending}>
            {m.link_issue()}
          </Button>
        </form>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}
