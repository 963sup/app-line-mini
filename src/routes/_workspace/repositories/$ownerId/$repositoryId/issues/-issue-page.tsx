import { Link } from '@tanstack/react-router'
import { AddIssueToProject } from '../../../../../../contexts/project/ui'
import { RepositoryIssues } from '../../../../../../contexts/repository/ui'
import { useRepositoryPage } from '../-repository-context'

export function IssuePage({ issueNumber }: { issueNumber?: number }) {
  const { subject, ownerId, repositoryId, owners, archived, refreshProjects } = useRepositoryPage()
  return (
    <RepositoryIssues
      key={repositoryId + ':' + (issueNumber ?? 'list')}
      subject={subject}
      ownerId={ownerId}
      repositoryId={repositoryId}
      issueNumber={issueNumber}
      archived={archived}
      renderIssueLink={(number) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
          params={{ ownerId, repositoryId, issueNumber: String(number) }}
        >
          查看 #{number}
        </Link>
      )}
      renderRelation={(ref) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
          params={{
            ownerId: ref.ownerId,
            repositoryId: ref.repositoryId,
            issueNumber: String(ref.number),
          }}
        >
          #{ref.number} {ref.title}
        </Link>
      )}
      renderEvidence={(ref) => (
        <Link
          to="/repositories/$ownerId/$repositoryId/documents/$documentId"
          params={{ ownerId, repositoryId, documentId: ref.documentId }}
          hash={ref.revisionId}
        >
          {ref.title} · 版本 {ref.version}
        </Link>
      )}
      onIssueChanged={refreshProjects}
      renderIssueActions={(issueId) => (
        <AddIssueToProject issueId={issueId} subject={subject} ownerId={ownerId} owners={owners} />
      )}
    />
  )
}
