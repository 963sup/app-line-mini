import {
  canAdvanceVersion,
  isImmediateVersionSuccessor,
} from '../../../core/resource/resource-version.core.ts'

type Governance = { archived: boolean; governanceVersion: number }
type Visibility = { visible: boolean; version: number }
type TransferState = Governance & {
  ownerId: string
  ownerGeneration: number
  accessVersion: number
  visibility?: Visibility
}
type Move = { sourceOwnerId: string; destinationOwnerId: string; expectedVersion?: number }

/** Archived roots reject metadata edits and renames. Archive state changes use the same governance version. */
export function nextGovernanceVersion(current: Governance, archived?: boolean) {
  const version = current.governanceVersion
  if (archived === undefined && current.archived) return
  if (archived !== undefined && archived === current.archived) return 'replay' as const
  if (canAdvanceVersion(version)) return version + 1
}

/** Hiding remains legal after archival. Only an exact successor replays an earlier change. */
export function changeRepositoryPublication(
  current: Governance & { visibility?: Visibility },
  change: Visibility,
) {
  const version = current.visibility ? current.visibility.version : 0
  if (change.visible && current.archived) return
  if (
    isImmediateVersionSuccessor(version, change.version) &&
    current.visibility &&
    current.visibility.visible === change.visible
  )
    return 'replay' as const
  if (version !== change.version || !canAdvanceVersion(version)) return
  return { visible: change.visible, version: version + 1 }
}

/** A creation receipt cannot resurrect a removed or transferred root, even after a return transfer. */
export function matchesRepositoryCreation(
  current: { ownerId: string; ownerGeneration: number },
  ownerId: string,
) {
  return current.ownerId === ownerId && current.ownerGeneration === 0
}

/** Current owners must be eligible before checking receipts, including on an apparent replay. */
export function matchesRepositoryMove(
  current: TransferState,
  intent: Move,
  receipt: {
    sourceOwnerId: unknown
    destinationOwnerId: unknown
    destinationGeneration: unknown
    expectedVersion: unknown
  },
) {
  return (
    current.ownerId === intent.destinationOwnerId &&
    receipt.sourceOwnerId === intent.sourceOwnerId &&
    receipt.destinationOwnerId === intent.destinationOwnerId &&
    Number.isSafeInteger(current.ownerGeneration) &&
    current.ownerGeneration > 0 &&
    receipt.destinationGeneration === current.ownerGeneration &&
    receipt.expectedVersion === intent.expectedVersion
  )
}

/** Ownership transfer invalidates previous grants and public visibility in the same transition. */
export function transferRepositoryOwnership(current: TransferState, intent: Move) {
  const generation = current.ownerGeneration
  const governance = current.governanceVersion
  const access = current.accessVersion
  const visibility = current.visibility?.version ?? 0
  if (
    current.archived ||
    current.ownerId !== intent.sourceOwnerId ||
    intent.sourceOwnerId === intent.destinationOwnerId ||
    !canAdvanceVersion(generation) ||
    !canAdvanceVersion(governance) ||
    !canAdvanceVersion(access) ||
    !canAdvanceVersion(visibility) ||
    (intent.expectedVersion !== undefined && intent.expectedVersion !== governance)
  )
    return
  return {
    ownerId: intent.destinationOwnerId,
    ownerGeneration: generation + 1,
    governanceVersion: governance + 1,
    teamReads: [],
    directReaders: [],
    directRoles: [],
    accessVersion: access + 1,
    visibility: { visible: false, version: visibility + 1 },
  }
}
