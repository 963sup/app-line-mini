import {
  RepositoryDocumentTargets,
  RepositoryEvidencePicker,
  RepositoryFileLabel,
} from '../../../features/resource/file/resource-file.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'
import {
  AccountLink,
  RepositoryLink,
} from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import { Link2 } from 'lucide-react'
import {
  RepositoryNavLink,
  repositoryDetail,
  useRepositoryNavigate,
} from '../../../layouts/repository/repository-navigation-entry.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { parseResourceNumber } from '../../../../../contexts/collaboration/contracts/repository-client.api'
import { createFileRoute } from '@tanstack/react-router'

import { VersionsPage } from '../version-control/repository-versions.page'
import {
  versionNavigation,
  versionSearch,
} from '../version-control/repository-version-navigation.view'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/content/documents',
)({
  validateSearch: versionSearch,
  component: RoutePage,
})

function RoutePage() {
  const params = Route.useParams()
  const { subject, repositoryId } = useRepositoryPageContext()
  const { branch } = Route.useSearch()
  const navigate = useRepositoryNavigate(Route.useNavigate())
  return (
    <RepositoryDocumentTargets scope={{ subject, repositoryId }}>
      {(targets) => (
        <VersionsPage
          section="content"
          blocks={{
            targets,
            pickFile: (choose) => (
              <RepositoryEvidencePicker scope={{ subject, repositoryId }} onPick={choose} />
            ),
            renderAnchor: (hash, selected, label) => (
              <RepositoryNavLink
                to="/repositories/$ownerId/$repositoryId/content/documents"
                params={params}
                search={{ branch: selected }}
                hash={hash}
                className="p-1 text-muted-foreground hover:text-foreground"
                aria-label={label ?? m.block_link()}
              >
                {label ?? <Link2 className="size-4" />}
              </RepositoryNavLink>
            ),
            renderReference: (ref, selected, caption) => {
              const local = ref.repositoryId === repositoryId
              const ownerId = local ? params.ownerId : ref.ownerId
              const label = caption ?? ref.kind + ' · ' + ref.id
              if ((ref.kind === 'User' || ref.kind === 'Organization') && !ref.revisionId)
                return (
                  <AccountLink kind={ref.kind} id={ref.id} fallback={<span>{label}</span>}>
                    {label}
                  </AccountLink>
                )
              if (!ownerId)
                return (
                  <span className="text-muted-foreground">
                    {m.block_moved()} · {label}
                  </span>
                )
              const target = { ownerId, repositoryId: ref.repositoryId }
              if (ref.kind === 'Repository' && ref.id === target.repositoryId && !ref.revisionId)
                return (
                  <RepositoryLink params={target} className="underline">
                    {label}
                  </RepositoryLink>
                )
              if (
                ref.kind === 'wiki' &&
                repositoryDetail('wiki', ref.id) &&
                (!ref.revisionId || parseResourceNumber(ref.revisionId) !== undefined)
              )
                return (
                  <RepositoryNavLink
                    className="underline"
                    to="/repositories/$ownerId/$repositoryId/wiki/$slug"
                    params={{ ...target, slug: ref.id }}
                    search={{ version: ref.revisionId ? Number(ref.revisionId) : undefined }}
                  >
                    {label}
                    {ref.revisionId && ' · ' + ref.revisionId}
                  </RepositoryNavLink>
                )
              if (ref.kind === 'issue' || ref.kind === 'discussion' || ref.kind === 'pull')
                return (
                  <RepositoryLink
                    className={caption && ref.kind === 'issue' ? 'block' : 'underline'}
                    section={
                      ref.kind === 'issue'
                        ? 'issues'
                        : ref.kind === 'discussion'
                          ? 'discussions'
                          : 'pulls'
                    }
                    params={{ ...target, number: Number(ref.id) }}
                  >
                    {ref.kind === 'issue'
                      ? (caption ?? m.view_issue_number_full({ number: ref.id }))
                      : ref.kind === 'discussion'
                        ? 'Discussion #' + ref.id
                        : 'PR #' + ref.id}
                  </RepositoryLink>
                )
              if (ref.kind === 'document' || ref.kind === 'block')
                return (
                  <RepositoryNavLink
                    className="underline"
                    to="/repositories/$ownerId/$repositoryId/content/documents"
                    params={target}
                    search={{ branch: local ? selected : undefined }}
                    hash={
                      ref.kind === 'block'
                        ? 'block.' + ref.id.replace(':', '.')
                        : 'document.' + ref.id
                    }
                  >
                    {label}
                  </RepositoryNavLink>
                )
              if (ref.kind === 'file' && ref.revisionId)
                return (
                  <RepositoryNavLink
                    className="underline"
                    to="/repositories/$ownerId/$repositoryId/content/files/$fileId"
                    params={{ ...target, fileId: ref.id }}
                    hash={ref.revisionId}
                  >
                    {local && (
                      <RepositoryFileLabel scope={{ subject, repositoryId }} fileId={ref.id} />
                    )}
                    <span title={ref.revisionId}>
                      {m.block_file()} ·{' '}
                      {(local &&
                        targets.find((file) => file.fileId === ref.id && file.id === ref.revisionId)
                          ?.version) ||
                        ref.revisionId.slice(0, 8)}
                    </span>
                  </RepositoryNavLink>
                )
              return (
                <span>
                  {label}
                  {ref.revisionId && ' · ' + ref.revisionId}
                </span>
              )
            },
          }}
          selectedBranch={branch}
          onBranchChange={(nextBranch) =>
            void navigate({ search: (previous) => ({ ...previous, branch: nextBranch }) })
          }
          renderNavigation={versionNavigation(params)}
        />
      )}
    </RepositoryDocumentTargets>
  )
}
