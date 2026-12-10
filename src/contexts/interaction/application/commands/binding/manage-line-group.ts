import type { LineBindingInput } from '../../../domain/binding/group-binding.ts'
import type { LineCapability } from '../../../domain/capability/capabilities.ts'
import type {
  GroupBindingSettings,
  ManagedLineResource,
} from '../../ports/out/binding/group-binding-settings.ts'

export async function manageLineGroup(
  input: LineBindingInput,
  actor: string,
  target: ManagedLineResource,
  settings: GroupBindingSettings,
  now: number,
  initialCapability?: LineCapability,
) {
  const { resource } = input
  const all = await settings.bindings(resource)
  const current = all.filter(
    (binding) => binding.ownerId === target.ownerId && binding.incarnation === target.incarnation,
  )
  if (input.action === 'inspect') {
    const bindings = await Promise.all(
      current.map(async (binding) => ({
        groupId: binding.groupId,
        state: binding.state,
        present: await settings.isPresent(binding),
        capabilities: Object.keys(binding.capabilities) as LineCapability[],
      })),
    )
    return { status: 'ok', bindings, available: target.allowed } as const
  }
  const groupId = input.groupId
  const binding = current.find((candidate) => candidate.groupId === groupId)
  if (input.action === 'bind') {
    if (
      (binding && (await settings.isPresent(binding))) ||
      (initialCapability && !target.allowed.includes(initialCapability))
    )
      return { status: 'conflict' } as const
    const allocated = await settings.bind({
      resource,
      ownerId: target.ownerId,
      ...(target.incarnation && { incarnation: target.incarnation }),
      subject: actor,
      groupId,
      capabilities: initialCapability ? { [initialCapability]: now } : {},
    })
    return { status: allocated ? 'ok' : 'conflict' } as const
  }
  if (!binding) return { status: 'not-found' } as const
  if (input.action === 'remove') settings.remove(resource, groupId)
  else if (input.action === 'set-state') {
    if (input.enabled && !(await settings.isPresent(binding)))
      return { status: 'conflict' } as const
    const state = input.enabled ? 'active' : 'disabled'
    if (binding.state !== state)
      settings.update(
        { ...binding, state, activatedAt: input.enabled ? now : binding.activatedAt },
        true,
      )
  } else {
    if (input.enabled && !target.allowed.includes(input.capability))
      return { status: 'conflict' } as const
    const capabilities = { ...binding.capabilities }
    if (input.enabled && capabilities[input.capability] === undefined) {
      capabilities[input.capability] = now
      settings.update({ ...binding, capabilities }, input.capability === 'issue-closed')
    } else if (!input.enabled && capabilities[input.capability] !== undefined) {
      delete capabilities[input.capability]
      settings.update({ ...binding, capabilities }, input.capability === 'issue-closed')
    }
  }
  return { status: 'ok' } as const
}
