import { isValidBranchName } from './repository-version-control-branch.entity.ts'
import type { Branch } from './repository-version-control-branch.entity.ts'
import { branchAt } from './repository-version-control-history.service.ts'

/** Old names remain retired because cross-repository PR endpoints use immutable names. */
type Directory = { branches: Array<Branch>; defaultBranch: string; retiredBranches?: Array<string> }
type Intent =
  | { action: 'rename-branch'; branch: string; expectedHeadCommitId: string; name: string }
  | { action: 'delete-branch' | 'set-default-branch'; branch: string; expectedHeadCommitId: string }
  | { action: 'protect-branch'; branch: string; expectedHeadCommitId: string; protected: boolean }

export function changeBranchDirectory<T extends Directory>(
  state: T,
  intent: Intent,
): T | undefined {
  const current = branchAt(state, intent.branch, intent.expectedHeadCommitId)
  if (!current) return
  const retired = state.retiredBranches ?? []
  if (intent.action === 'set-default-branch') {
    if (state.defaultBranch === current.name) return
    return { ...state, defaultBranch: current.name }
  }
  if (intent.action === 'protect-branch') {
    if (Boolean(current.protected) === intent.protected) return
    return {
      ...state,
      branches: state.branches.map((b) =>
        b === current ? { ...b, protected: intent.protected } : b,
      ),
    }
  }
  if (current.protected) return
  switch (intent.action) {
    case 'delete-branch': {
      if (current.name === state.defaultBranch) return
      return {
        ...state,
        branches: state.branches.filter((b) => b !== current),
        retiredBranches: [...retired, current.name],
      }
    }
    case 'rename-branch': {
      if (
        !isValidBranchName(intent.name) ||
        retired.includes(intent.name) ||
        state.branches.some((b) => b.name === intent.name)
      )
        return
      return {
        ...state,
        defaultBranch: state.defaultBranch === current.name ? intent.name : state.defaultBranch,
        branches: state.branches.map((b) => (b === current ? { ...b, name: intent.name } : b)),
        retiredBranches: [...retired, current.name],
      }
    }
  }
}
