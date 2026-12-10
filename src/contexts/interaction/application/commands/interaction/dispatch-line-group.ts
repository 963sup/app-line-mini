import { capabilitiesFor } from '../../../domain/capability/capabilities.ts'
import type { InteractionIntent } from '../../../domain/interaction/interaction-intent.ts'
import type { GroupBinding } from '../../../domain/binding/group-binding.ts'
import { activeLineCapability } from '../../../domain/capability/active-line-capability.ts'

export async function dispatchLineGroup<Access, Outcome extends { status: string }>(
  command: InteractionIntent,
  occurredAt: number,
  sources: {
    bindings(): Promise<GroupBinding[]>
    isPresent(binding: GroupBinding): Promise<boolean>
    authorize(binding: GroupBinding): Promise<Access | undefined>
    perform(binding: GroupBinding, access: Access): Promise<Outcome>
  },
) {
  const candidates = (await sources.bindings()).filter(
    ({ resource }) =>
      (!command.target || resource.id === command.target) &&
      capabilitiesFor(resource.kind).includes(command.capability),
  )
  const target = candidates.length === 1 ? candidates[0].resource : null
  if (!candidates.length) return { status: 'unbound', resource: null } as const

  const enabled = await Promise.all(
    candidates.map(async (binding) =>
      activeLineCapability(binding, command.capability, occurredAt) &&
      (await sources.isPresent(binding))
        ? binding
        : undefined,
    ),
  )
  const active = enabled.filter((binding) => binding !== undefined)
  if (!active.length) return { status: 'disabled', resource: target } as const

  const authorized = await Promise.all(
    active.map(async (binding) => {
      const access = await sources.authorize(binding)
      return access === undefined ? undefined : { binding, access }
    }),
  )
  const permitted = authorized.filter((entry) => entry !== undefined)
  if (!permitted.length) return { status: 'forbidden', resource: target } as const
  if (permitted.length !== 1) return { status: 'ambiguous', resource: null } as const
  const { binding, access } = permitted[0]
  return { ...(await sources.perform(binding, access)), resource: binding.resource }
}
