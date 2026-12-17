import type { ResourceScope } from '../../../../../core/resource/scope.ts'
import { bindingSettingsTarget } from '../../queries/group-binding/resolve-line-resource.ts'
import type { resolveLineResource } from '../../queries/group-binding/resolve-line-resource.ts'
import { isOrganizationId } from '../../../domain/ownership/governed-account.ts'
import { matchesBindingScope } from '../../../domain/group-binding/group-binding.ts'
import type { LineBindingInput } from '../../../domain/group-binding/group-binding.ts'
import type { LineCapability } from '../../../domain/group-binding/capabilities.ts'
import type {
  GroupBindingSettings,
  ManagedLineResource,
} from '../../ports/out/group-binding/group-binding-settings.ts'

type NotificationSettings = { repositoryId: string; action: string; groupId?: string }

export type GroupSettingsCommand =
  | { kind: 'scoped'; data: LineBindingInput }
  | { kind: 'legacy'; data: NotificationSettings }

/**
 * Authorize both settings entrances against the current resource generation.
 * Ask each source for its own eligibility before using this attempt's binding Port.
 */
export async function manageGroupSettings(
  subject: string,
  command: GroupSettingsCommand,
  settings: GroupBindingSettings,
  sources: {
    resolve: (resource: ResourceScope, subject: string) => ReturnType<typeof resolveLineResource>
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
  const resource =
    command.kind === 'scoped'
      ? command.data.resource
      : { kind: 'Repository' as const, id: command.data.repositoryId }
  const resolved = await sources.resolve(resource, subject)
  if (resolved.status !== 'ok') return resolved
  const facts = resolved.target
  const target = bindingSettingsTarget(resource.kind, facts, {
    'check-in-out': facts.archived !== undefined && sources.canEnableGroupCheckIn(facts),
    'issue-closed': facts.organizationOwned === true && sources.eligibleForGroupDelivery(facts),
  })
  const now = sources.now()
  return command.kind === 'scoped'
    ? manageLineGroup(command.data, subject, target, settings, now)
    : manageRepositoryGroupNotification(command.data, subject, target, settings, now)
}

export async function manageLineGroup(
  input: LineBindingInput,
  actor: string,
  target: ManagedLineResource,
  settings: GroupBindingSettings,
  now: number,
  initialCapability?: LineCapability,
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
    if (
      (binding && (await settings.isPresent(binding))) ||
      (initialCapability && !target.allowed.includes(initialCapability))
    )
      return { status: 'conflict' } as const
    const allocated = await settings.bind(
      {
        resource,
        ownerId: target.ownerId,
        ...(target.incarnation && { incarnation: target.incarnation }),
        subject: actor,
        groupId,
        capabilities: initialCapability ? { [initialCapability]: now } : {},
      },
      now,
    )
    if (allocated) settings.recordChange(input, actor, target.ownerId, now)
    return { status: allocated ? 'ok' : 'conflict' } as const
  }
  if (!binding) return { status: 'not-found' } as const
  if (input.action === 'remove') settings.remove(resource, groupId)
  else if (input.action === 'set-state') {
    if (input.enabled && !(await settings.isPresent(binding)))
      return { status: 'conflict' } as const
    const state = input.enabled ? 'active' : 'disabled'
    if (binding.state === state) return { status: 'ok' } as const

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
    } else return { status: 'ok' } as const
  }
  settings.recordChange(input, actor, target.ownerId, now)
  return { status: 'ok' } as const
}

/** Repository 通知設定只管理在席且已啟用關閉通知的群組。兩種設定入口共用綁定與撤銷的用例和交易。 */
export async function manageRepositoryGroupNotification(
  input: NotificationSettings,
  actor: string,
  target: ManagedLineResource,
  port: GroupBindingSettings,
  now: number,
) {
  if (!isOrganizationId(target.ownerId)) return { status: 'not-found' } as const
  const resource = { kind: 'Repository', id: input.repositoryId } as const
  const inspect = await manageLineGroup({ action: 'inspect', resource }, actor, target, port, now)
  const binding = inspect.bindings?.find(
    (row) => row.state === 'active' && row.present && row.capabilities.includes('issue-closed'),
  )
  if (input.action === 'inspect')
    return {
      status: 'ok',
      eligible: target.allowed.includes('issue-closed'),
      state: binding ? 'active' : 'unbound',
      ...(binding && { groupId: binding.groupId }),
    } as const
  if (input.action === 'remove')
    return binding
      ? manageLineGroup(
          { action: 'remove', resource, groupId: binding.groupId },
          actor,
          target,
          port,
          now,
        )
      : ({ status: 'ok' } as const)
  if (input.action !== 'bind' || !input.groupId || !/^C[0-9a-f]{32}$/i.test(input.groupId))
    return { status: 'invalid' } as const
  if (binding) return { status: 'conflict' } as const
  return manageLineGroup(
    { action: 'bind', resource, groupId: input.groupId },
    actor,
    target,
    port,
    now,
    'issue-closed',
  )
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
