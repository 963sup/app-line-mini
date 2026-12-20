import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import type { ReactNode } from 'react'
import { reachableVersionHistory } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import type { VersionScope } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { useVersions } from './repository-version-queries.model'

export function RepositoryVersionBar({
  scope,
  selectedBranch,
  disabled,
  onBranchChange,
  renderLinks,
}: {
  scope: VersionScope
  selectedBranch?: string
  disabled: boolean
  onBranchChange: (branch: string) => void
  renderLinks: (branch: string, branches: number, commits: number) => ReactNode
}) {
  const query = useVersions(scope)
  if (!query.isSuccess) return null
  const view = query.data
  const branch =
    view.branches.find((item) => item.name === selectedBranch) ??
    view.branches.find((item) => item.name === view.defaultBranch)
  if (!branch) return null
  const commits = branch.headCommitId
    ? (reachableVersionHistory(view.commits, branch.headCommitId)?.length ?? 0)
    : 0
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3 text-sm">
      <NativeSelect
        disabled={disabled}
        aria-label="Branch"
        className="max-w-32"
        value={branch.name}
        onChange={(e) => onBranchChange(e.target.value)}
      >
        {view.branches.map((item) => (
          <NativeSelectOption key={item.name} value={item.name}>
            {item.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {renderLinks(branch.name, view.branches.length, commits)}
    </div>
  )
}
