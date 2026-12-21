import { advanceWork } from '../domain/channel-group-binding-group-work.policy.ts'
import type { WorkChange } from '../domain/channel-group-binding-group-work.policy.ts'
import type { ResourceScope } from '../../../core/resource/resource-scope.core.ts'
import { bindingSettingsTarget, workScope } from './channel-resolve-line-resource.query.ts'
import type { GroupSources } from './channel-resolve-line-resource.query.ts'
import {
  changeBinding,
  matchesBindingScope,
} from '../domain/channel-group-binding-resource-group.aggregate.ts'
import type { LineBindingInput } from '../ports/inbound/channel-group-settings.in-port.ts'
import type { LineCapability } from '../domain/channel-group-binding-capabilities.vo.ts'
import type {
  GroupBindingSettings,
  ManagedLineResource,
} from '../ports/outbound/channel-group-binding-settings.out-port.ts'

export type GroupWorkCommand = {
  kind: 'work'
  data: { action: 'group-work'; resource: ResourceScope; groupId: string; change?: WorkChange }
}
export type GroupSettingsCommand = { kind: 'scoped'; data: LineBindingInput }

/**
 * Authorize group settings against the current resource generation.
 * Ask each source for its own eligibility before using this attempt's binding Port.
 */
export async function manageGroupSettings(
  subject: string,
  command: GroupSettingsCommand | GroupWorkCommand,
  settings: GroupBindingSettings,
  sources: GroupSources & {
    canEnableGroupCheckIn: (facts: { organizationOwned: boolean; archived: boolean }) => boolean
    eligibleForGroupDelivery: (facts: {
      ownerId: string
      incarnation: string
      public: boolean
      archived: boolean
    }) => boolean
    now: () => number
  },
) {
  const { resource } = command.data
  const resolved =
    command.kind === 'work'
      ? await workScope(sources, resource, subject, command.data.change)
      : await sources.resolve(resource, subject)
  if (resolved.status !== 'ok') return resolved
  const facts = resolved.target
  const target = bindingSettingsTarget(resource.kind, facts, {
    'check-in-out': facts.archived !== undefined && sources.canEnableGroupCheckIn(facts),
    'issue-closed': facts.organizationOwned === true && sources.eligibleForGroupDelivery(facts),
  })
  const now = sources.now()
  if (command.kind === 'work') {
    const { groupId, change } = command.data
    if (resource.kind !== 'Repository' && resource.kind !== 'Project')
      return { status: 'invalid' } as const
    const binding = (await settings.bindings(resource, groupId)).find(
      (b) =>
        b.groupId === groupId &&
        b.resource.kind === resource.kind &&
        b.resource.id === resource.id &&
        matchesBindingScope(b, target),
    )
    if (!binding || binding.state !== 'active' || !(await settings.isPresent(binding)))
      return { status: 'not-found' } as const
    if (!change)
      return { status: 'ok', revision: binding.revision, work: binding.work ?? null } as const
    if (facts.archived || change.revision !== binding.revision)
      return { status: 'conflict' } as const
    const work = advanceWork(binding.work, change, subject, now)
    if (!work) return { status: 'conflict' } as const
    settings.update({ ...binding, work }, false)
    settings.recordChange({ ...command.data, change }, subject, target.ownerId, now)
    return { status: 'ok', work } as const
  }
  return manageLineGroup(command.data, subject, target, settings, now)
}

export async function manageLineGroup(
  input: LineBindingInput,
  actor: string,
  target: ManagedLineResource,
  settings: GroupBindingSettings,
  now: number,
) {
  const { resource } = input
  const all = await settings.bindings(
    resource,
    input.action === 'inspect' ? undefined : input.groupId,
  )
  const current = all.filter((binding) => matchesBindingScope(binding, target))
  if (input.action === 'inspect') {
    const bindings = []
    for (let offset = 0; offset < current.length; offset += 20) {
      const page = await Promise.all(
        current.slice(offset, offset + 20).map(async (binding) => ({
          groupId: binding.groupId,
          state: binding.state,
          present: await settings.isPresent(binding),
          capabilities: Object.keys(binding.capabilities) as Array<LineCapability>,
        })),
      )
      bindings.push(...page)
    }
    return { status: 'ok', bindings, available: target.allowed } as const
  }
  const groupId = input.groupId
  const binding = current.find((candidate) => candidate.groupId === groupId)
  if (input.action === 'bind') {
    if (binding && (await settings.isPresent(binding))) return { status: 'conflict' } as const
    const allocated = await settings.bind(
      {
        resource,
        ownerId: target.ownerId,
        ...(target.incarnation && { incarnation: target.incarnation }),
        subject: actor,
        groupId,
        capabilities: {},
      },
      now,
    )
    if (allocated) settings.recordChange(input, actor, target.ownerId, now)
    return { status: allocated ? 'ok' : 'conflict' } as const
  }
  if (!binding) return { status: 'not-found' } as const
  if (input.action === 'remove') settings.remove(resource, groupId)
  else {
    if (
      input.enabled &&
      (input.action === 'set-state'
        ? !(await settings.isPresent(binding))
        : !target.allowed.includes(input.capability))
    )
      return { status: 'conflict' } as const
    const next = changeBinding(binding, input, now)
    if (!next) return { status: 'ok' } as const
    settings.update(next, input.action === 'set-state' || input.capability === 'issue-closed')
  }
  settings.recordChange(input, actor, target.ownerId, now)
  return { status: 'ok' } as const
}

/** Identification grants no resource access. Only a currently linked account may record or see the group ID. */
export async function identifyLinkedGroup(
  userId: string,
  groupId: string,
  timestamp: number,
  resolve: (id: string) => Promise<{ subject: string } | undefined>,
  identify: (subject: string, groupId: string, timestamp: number) => Promise<unknown>,
) {
  const actor = await resolve(userId)
  if (!actor) return false
  await identify(actor.subject, groupId, timestamp)
  return true
}
