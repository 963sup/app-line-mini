import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import {
  reachableVersionHistory,
  type VersionScope,
} from '../../../../contexts/repository/contracts/client.ts'
import { versionOptions } from './version-queries'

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
  const query = useQuery(versionOptions(scope))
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
