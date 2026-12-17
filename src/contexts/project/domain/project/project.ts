import {
  canAdvanceVersion,
  isImmediateVersionSuccessor,
} from '../../../../core/resource/version.ts'

export function projectTitle(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 512) return undefined
  return value.trim() || undefined
}

type Lifecycle = { closed: boolean; version: number }
type Visibility = { visible: boolean; version: number }

/** Closing and reopening consume the observed version, even for competing identical intents. */
export function changeProjectLifecycle(
  state: Lifecycle | undefined,
  closed: boolean,
  version: number,
) {
  const current = state ?? { closed: false, version: 0 }
  if (current.closed === closed || current.version !== version || !canAdvanceVersion(version))
    return
  return { closed, version: version + 1 }
}

/** Visibility accepts an immediate exact replay without advancing the revision. */
export function changeProjectVisibility(
  state: Visibility | undefined,
  visible: boolean,
  version: number,
) {
  const current = state ?? { visible: false, version: 0 }
  if (isImmediateVersionSuccessor(current.version, version) && current.visible === visible)
    return current
  if (current.version !== version || !canAdvanceVersion(current.version)) return
  return { visible, version: version + 1 }
}
