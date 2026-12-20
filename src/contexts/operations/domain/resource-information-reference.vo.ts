import type { ResourceScope } from '../../../core/resource/resource-scope.core.ts'
import { sameResourceRef } from '../../../core/resource/resource-ref.core.ts'

export type SourceVersion = Readonly<{
  source: 'Content' | 'Repository'
  scope: ResourceScope
  assetId: string
  revision: string
}>
export type WorkReference = SourceVersion & Readonly<{ workId: string; purpose: string }>

/** Call only with current source facts for this viewer and the requested revision. */
function canUseReference(ref: WorkReference, current: SourceVersion | undefined) {
  return (
    current !== undefined &&
    [ref.scope.id, ref.assetId, ref.revision, ref.workId, ref.purpose].every((id) => id.trim()) &&
    ref.source === current.source &&
    sameResourceRef(ref.scope, current.scope) &&
    ref.assetId === current.assetId &&
    ref.revision === current.revision
  )
}

/** The caller verifies the work endpoint. Copy identity only, never content or permissions. */
export function pinReference(
  version: SourceVersion,
  workId: string,
  purpose: string,
  canReadSource: boolean,
): WorkReference | undefined {
  return confirmedReference(
    { ...version, workId, purpose },
    canReadSource === true ? version : undefined,
  )
}

/** A source must supply the authorized revision for this attempt. */
export function confirmedReference(
  expected: WorkReference,
  current: SourceVersion | undefined,
): WorkReference | undefined {
  if (!canUseReference(expected, current)) return
  const { source, scope, assetId, revision, workId, purpose } = expected
  return {
    source,
    scope: { kind: scope.kind, id: scope.id },
    assetId,
    revision,
    workId,
    purpose,
  }
}
