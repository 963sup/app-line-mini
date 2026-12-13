import * as m from '@/app/i18n/generated/messages.js'
import { Suspense, type ComponentProps } from 'react'
import { AddIssueToProject } from '../../features/project'
import { RepositoryEvidencePicker } from '../../features/content/file'
import { RepositoryIssues } from '../../features/repository'
import { IssueMentionPicker } from '../../widgets/issue-mentions'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export type IssueLinks = Pick<
  ComponentProps<typeof RepositoryIssues>,
  'renderIssueLink' | 'renderRelation' | 'renderEvidence'
>

export function IssueWorkspacePage({
  issueNumber,
  list,
  links,
}: {
  issueNumber?: number
  list?: ComponentProps<typeof RepositoryIssues>['list']
  links: IssueLinks
}) {
  const { subject, ownerId, repositoryId, owners, canManage, archived, refreshProjects } =
    useRepositoryPageContext()
  return (
    <Suspense fallback={<p role="status">{m.loading_issues()}</p>}>
      <RepositoryIssues
        canWrite={canManage}
        key={repositoryId + ':' + (issueNumber ?? 'list')}
        subject={subject}
        ownerId={ownerId}
        repositoryId={repositoryId}
        issueNumber={issueNumber}
        list={list}
        renderMentionPicker={(insert) => <IssueMentionPicker subject={subject} insert={insert} />}
        archived={archived}
        evidencePicker={<RepositoryEvidencePicker scope={{ subject, repositoryId }} />}
        {...links}
        onIssueChanged={refreshProjects}
        renderIssueActions={(issueId) => (
          <AddIssueToProject
            issueId={issueId}
            subject={subject}
            ownerId={ownerId}
            owners={owners}
          />
        )}
      />
    </Suspense>
  )
}
