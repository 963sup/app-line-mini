import { isLineCapabilityActiveAt } from '../domain/channel-group-binding-active-line-capability.policy.ts'
import type { GroupListing } from '../ports/outbound/channel-group-binding-settings.out-port.ts'
import type {
  GroupCheckInIntent,
  GroupCheckInRecord,
  GroupCheckInResult,
} from '../domain/channel-group-binding-capabilities.vo.ts'
import { authorizeBoundCheckIn } from './channel-resolve-line-resource.query.ts'

type BindingAccess = { ownerId: string; ownerGeneration: number; archived: boolean }
type GroupCheckInSources<TAccess, TEvent> = GroupListing & {
  authorize: (
    repositoryId: string,
    ownerId: string,
    subject: string,
  ) => Promise<TAccess | undefined>
  break: (
    repositoryId: string,
    ownerId: string,
    access: TAccess,
    subject: string,
    requestedAt: number,
  ) => Promise<{ status: string; event?: TEvent }>
}

function supportsGroupCheckIn(capability: unknown) {
  return capability === 'check-in-out'
}

async function dispatchGroupCheckIn<TAccess extends BindingAccess, TEvent>(
  command: GroupCheckInIntent,
  groupId: string,
  subject: string,
  occurredAt: number,
  sources: GroupCheckInSources<TAccess, TEvent>,
  revisions: Array<string>,
) {
  const candidates = (await sources.forGroup(groupId)).filter(
    (binding) =>
      binding.groupId === groupId &&
      (!command.target || binding.resource.id === command.target) &&
      binding.resource.kind === 'Repository' &&
      supportsGroupCheckIn(command.capability),
  )
  const target = candidates.length === 1 ? candidates[0].resource : null
  if (!candidates.length) return { status: 'unbound', resource: null } as const

  const enabled = await Promise.all(
    candidates.map(async (binding) =>
      isLineCapabilityActiveAt(binding, command.capability, occurredAt) &&
      (await sources.isPresent(binding))
        ? binding
        : undefined,
    ),
  )
  const active = enabled.filter((binding) => binding !== undefined)
  if (!active.length) return { status: 'disabled', resource: target } as const

  const authorized = await Promise.all(
    active.map(async (binding) => {
      const access = await authorizeBoundCheckIn(binding, () =>
        sources.authorize(binding.resource.id, binding.ownerId, subject),
      )
      if (!access || !binding.revision) return
      revisions.push(binding.revision)
      return { binding, access }
    }),
  )
  const permitted = authorized.filter((entry) => entry !== undefined)
  if (!permitted.length) return { status: 'forbidden', resource: target } as const
  if (permitted.length !== 1) return { status: 'ambiguous', resource: null } as const
  const { binding, access } = permitted[0]
  if (command.action !== 'break') return { status: 'open-app', resource: binding.resource } as const
  return {
    ...(await sources.break(binding.resource.id, binding.ownerId, access, subject, occurredAt)),
    resource: binding.resource,
  }
}

/**
 * Execute a verified interaction once. The source result, interaction record and
 * reply staging must all participate in the caller's transaction. A denied
 * business action is still a recorded interaction; an exception aborts all writes.
 */
export async function commitGroupCheckIn<TAccess extends BindingAccess, TEvent>(
  command: GroupCheckInIntent,
  input: { eventId: string; groupId: string; subject: string | null; occurredAt: number },
  ports: GroupCheckInSources<TAccess, TEvent> & {
    exists: () => Promise<boolean>
    record: (entry: GroupCheckInRecord) => void
    stageReply: (result: GroupCheckInResult, revisions: Array<string>) => string | undefined
  },
) {
  if (await ports.exists()) return
  const revisions: Array<string> = []
  const outcome = input.subject
    ? await dispatchGroupCheckIn(
        command,
        input.groupId,
        input.subject,
        input.occurredAt,
        ports,
        revisions,
      )
    : ({ status: 'unauthenticated', resource: null } as const)
  ports.record({
    ...input,
    resource: outcome.resource,
    capability: command.capability,
    action: command.action,
    result: outcome.status,
  })
  return {
    replyId: ports.stageReply(outcome, revisions),
    event: 'event' in outcome ? outcome.event : undefined,
  }
}

/** Identity resolution precedes the retriable write. Only a committed reply can be sent. */
export async function runGroupCheckIn(
  userId: string | undefined,
  ports: {
    identity: (userId: string) => Promise<{ subject: string } | undefined>
    commit: (
      subject: string | null,
      receivedAt: number,
    ) => Promise<{ replyId: string | undefined } | undefined>
    now: () => number
  },
) {
  const actor = userId ? await ports.identity(userId) : undefined
  const committed = await ports.commit(actor?.subject ?? null, ports.now())
  return committed?.replyId
}
