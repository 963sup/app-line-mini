import { activeLineCapability } from '../../../../account/contracts/index.ts'
import type { GroupBinding } from '../../../../account/contracts/index.ts'
import type {
  GroupCheckInIntent,
  GroupCheckInRecord,
  GroupCheckInResult,
} from '../../../domain/activity/group-check-in.ts'

function supportsGroupCheckIn(capability: unknown) {
  return capability === 'check-in-out'
}

async function dispatchGroupCheckIn<TAccess, TOutcome extends { status: string }>(
  command: GroupCheckInIntent,
  occurredAt: number,
  sources: {
    bindings: () => Promise<Array<GroupBinding>>
    isPresent: (binding: GroupBinding) => Promise<boolean>
    authorize: (binding: GroupBinding) => Promise<TAccess | undefined>
    perform: (binding: GroupBinding, access: TAccess) => Promise<TOutcome>
  },
) {
  const candidates = (await sources.bindings()).filter(
    ({ resource }) =>
      (!command.target || resource.id === command.target) &&
      resource.kind === 'Repository' &&
      supportsGroupCheckIn(command.capability),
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

/**
 * Execute a verified interaction once. The source result, interaction record and
 * reply staging must all participate in the caller's transaction. A denied
 * business action is still a recorded interaction; an exception aborts all writes.
 */
export async function commitGroupCheckIn<TAccess, TEvent>(
  command: GroupCheckInIntent,
  input: { eventId: string; groupId: string; subject: string | null; occurredAt: number },
  ports: {
    exists: () => Promise<boolean>
    bindings: () => Promise<Array<GroupBinding>>
    isPresent: (binding: GroupBinding) => Promise<boolean>
    authorize: (binding: GroupBinding) => Promise<TAccess | undefined>
    perform: (binding: GroupBinding, access: TAccess) => Promise<{ status: string; event?: TEvent }>
    record: (entry: GroupCheckInRecord) => void
    stageReply: (result: GroupCheckInResult) => string
  },
) {
  if (await ports.exists()) return
  const outcome = input.subject
    ? await dispatchGroupCheckIn(command, input.occurredAt, ports)
    : ({ status: 'unauthenticated', resource: null } as const)
  ports.record({
    ...input,
    resource: outcome.resource,
    capability: command.capability,
    action: command.action,
    result: outcome.status,
  })
  return {
    replyId: ports.stageReply(outcome),
    event: 'event' in outcome ? outcome.event : undefined,
  }
}
