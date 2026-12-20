import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Suspense } from 'react'
import type { ComponentProps } from 'react'
import { AddIssueToProject } from '../../../features/project/project-public.entry'
import { RepositoryEvidencePicker } from '../../../features/resource/file/resource-file.entry'
import {
  IssueSources,
  RepositoryIssues,
} from '../../../features/repository/repository-public.entry'
import { IssueMentionPicker } from '../../../widgets/issue-mentions/issue-mentions-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

export type IssueLinks = { renderSource: ComponentProps<typeof IssueSources>['render'] } & Pick<
  ComponentProps<typeof RepositoryIssues>,
  'renderIssueLink' | 'renderRelation' | 'renderEvidence'
>

export function IssueWorkspacePage({
  issueNumber,
  list,
  links: { renderSource, ...links },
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
        renderIssueActions={(issueId, sourceBlock) => (
          <>
            <AddIssueToProject
              issueId={issueId}
              subject={subject}
              ownerId={ownerId}
              owners={owners}
            />
            {issueNumber !== undefined && (
              <IssueSources
                scope={{ subject, ownerId, repositoryId }}
                sourceBlock={sourceBlock}
                number={issueNumber}
                render={renderSource}
              />
            )}
          </>
        )}
      />
    </Suspense>
  )
}
