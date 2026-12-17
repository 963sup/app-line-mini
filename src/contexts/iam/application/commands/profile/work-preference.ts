import type { WorkPreferenceStore, WorkTarget } from '../../ports/out/profile/work-preference.ts'

type WorkPreferenceInput =
  | { action: 'read' }
  | { action: 'set'; version: number; target: WorkTarget }
  | { action: 'clear'; version: number }

/** Only a deliberate change advances the revision. A stale preference is never migrated implicitly. */
export async function manageWorkPreference(
  input: WorkPreferenceInput,
  store: WorkPreferenceStore,
  resolve: (id: string) => Promise<{ archived: boolean; ownerGeneration: number } | undefined>,
) {
  const current = await store.read()
  if (!current) return { status: 'forbidden' } as const
  if (
    input.action !== 'read' &&
    (input.version !== current.version || current.version === Number.MAX_SAFE_INTEGER)
  )
    return { status: 'conflict' } as const
  const target =
    input.action === 'set' ? input.target : input.action === 'clear' ? null : current.target
  if (target) {
    const source = await resolve(target.repositoryId)
    if (!source || source.archived || source.ownerGeneration !== target.ownerGeneration) {
      if (input.action === 'set') return { status: 'forbidden' } as const
      return { status: 'ok', version: current.version, target: null, invalidated: true } as const
    }
  }
  const version = current.version + (input.action === 'read' ? 0 : 1)
  if (input.action !== 'read') store.save({ version, target })
  return { status: 'ok', version, target, invalidated: false } as const
}
