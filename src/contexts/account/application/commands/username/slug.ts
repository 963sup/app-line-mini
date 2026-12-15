import { slugTarget } from '../../../domain/username/address.ts'
import { namespaceEntry, resolveName } from '../../../../../core/resource/namespace.ts'
import type { Namespace } from '../../../../../core/resource/namespace.ts'
import { decideName } from '../../../domain/username/username.ts'
import type { Binding, SlugStore } from '../../ports/out/username/slug-store.ts'

type SlugInput =
  | { action: 'read'; id: string }
  | { action: 'resolve'; slug: string }
  | {
      action: 'change'
      id: string
      slug: string
      generation: string
      subject: string
      requestId: string
      expectedVersion: number
    }

/** Verify both ends of an alias against the live resource in this attempt. */
export async function accessSlug(
  input: SlugInput,
  scope: Exclude<Namespace, 'platform'>,
  username: string,
  store: SlugStore,
  liveGeneration: (id: string) => Promise<string | undefined>,
) {
  const missing = { status: 'not-found' } as const
  const conflict = { status: 'conflict' } as const
  const { owner } = scope
  const targetFor = (binding: Binding) => slugTarget(scope, binding)
  const requested = input.action === 'read' ? undefined : namespaceEntry(scope, input.slug)
  if (input.action !== 'read' && !requested)
    return input.action === 'resolve' ? missing : ({ status: 'invalid' } as const)
  const bindings = new Map<string, ReturnType<typeof targetFor> | null>()
  async function lookup(key: string) {
    const value = await store.binding(key)
    bindings.set(key, value ? targetFor(value) : null)
    return value
  }
  const original = input.action === 'resolve' && requested ? await lookup(requested.key) : null
  const id = input.action === 'resolve' ? original?.id : input.id
  if (!id) return missing
  const generation = await liveGeneration(id)
  if (!generation || (original && original.generation !== generation)) return missing
  if (input.action === 'change' && input.generation !== generation) return conflict
  const target = targetFor({ id, generation })
  const [current, receipt] = await Promise.all([
    store.current(target.id),
    input.action === 'change' ? store.receipt(input.subject, input.requestId) : undefined,
  ])
  const canonical = current && namespaceEntry(scope, current.name)
  const keys = new Set([canonical?.key, requested?.key])
  await Promise.all([...keys].flatMap((key) => (key && !bindings.has(key) ? [lookup(key)] : [])))
  const base = { status: 'ok', ownerId: owner.id, id, generation, username } as const
  if (input.action !== 'change') {
    if (!current) return input.action === 'read' ? { ...base, slug: null, version: 0 } : missing
    const result = resolveName(
      scope,
      input.action === 'read' ? current.name : input.slug,
      { target, name: current.name },
      bindings,
    )
    return result ? { ...base, slug: result.name, version: current.version } : missing
  }
  if (!requested) return { status: 'invalid' } as const
  const intent = { target, name: requested.name, expectedVersion: input.expectedVersion }
  const decision = decideName(
    scope,
    intent,
    current ?? { name: null, version: 0 },
    bindings,
    receipt,
  )
  if (!('version' in decision)) return conflict
  const { version } = decision
  if (decision.status === 'bind') {
    if (bindings.get(requested.key) === null) store.reserve(requested.key, { id, generation })
    store.update(target.id, { name: intent.name, version })
  }
  if (decision.status !== 'replay')
    store.record(input.subject, input.requestId, { ...intent, version })
  return { ...base, slug: intent.name, version }
}
