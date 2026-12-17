import { activeLineCapability } from '../../../../iam/contracts/index.ts'
import type { GroupBinding } from '../../../../iam/contracts/index.ts'
import type {
  GroupCheckInIntent,
  GroupCheckInRecord,
  GroupCheckInResult,
} from '../../../domain/human/group-check-in.ts'

function supportsGroupCheckIn(capability: unknown) {
  return capability === 'check-in-out'
}

type GroupParticipation = { action: 'check-in' } | { action: 'check-out'; requestedAt: number }
type GroupSources<TAccess, TEvent> = {
  bindings: () => Promise<Array<GroupBinding>>
  isPresent: (binding: GroupBinding) => Promise<boolean>
  authorize: (binding: GroupBinding, subject: string) => Promise<TAccess | undefined>
  perform: (
    binding: GroupBinding,
    access: TAccess,
    subject: string,
    intent: GroupParticipation,
  ) => Promise<{ status: string; event?: TEvent }>
}

async function dispatchGroupCheckIn<TAccess, TEvent>(
  command: GroupCheckInIntent,
  groupId: string,
  subject: string,
  occurredAt: number,
  sources: GroupSources<TAccess, TEvent>,
) {
  const candidates = (await sources.bindings()).filter(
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
      const access = await sources.authorize(binding, subject)
      return access === undefined ? undefined : { binding, access }
    }),
  )
  const permitted = authorized.filter((entry) => entry !== undefined)
  if (!permitted.length) return { status: 'forbidden', resource: target } as const
  if (permitted.length !== 1) return { status: 'ambiguous', resource: null } as const
  const { binding, access } = permitted[0]
  // A delayed check-out must not close a session opened after the verified event.
  const intent: GroupParticipation =
    command.action === 'check-out'
      ? { action: 'check-out', requestedAt: occurredAt }
      : { action: 'check-in' }
  return {
    ...(await sources.perform(binding, access, subject, intent)),
    resource: binding.resource,
  }
}

/**
 * Execute a verified interaction once. The source result, interaction record and
 * reply staging must all participate in the caller's transaction. A denied
 * business action is still a recorded interaction; an exception aborts all writes.
 */
export async function commitGroupCheckIn<TAccess, TEvent>(
  command: GroupCheckInIntent,
  input: { eventId: string; groupId: string; subject: string | null; occurredAt: number },
  ports: GroupSources<TAccess, TEvent> & {
    exists: () => Promise<boolean>
    record: (entry: GroupCheckInRecord) => void
    stageReply: (result: GroupCheckInResult) => string
  },
) {
  if (await ports.exists()) return
  const outcome = input.subject
    ? await dispatchGroupCheckIn(command, input.groupId, input.subject, input.occurredAt, ports)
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

/** Identity resolution precedes the retriable write. Only the committed attempt may dispatch an event. */
export async function runGroupCheckIn<TEvent>(
  userId: string | undefined,
  ports: {
    identity: (userId: string) => Promise<{ subject: string } | undefined>
    commit: (
      subject: string | null,
      receivedAt: number,
    ) => Promise<{ replyId: string; event: TEvent | undefined } | undefined>
    dispatch: (event: TEvent) => Promise<unknown>
    now: () => number
  },
) {
  const actor = userId ? await ports.identity(userId) : undefined
  const committed = await ports.commit(actor?.subject ?? null, ports.now())
  if (committed?.event) await ports.dispatch(committed.event)
  return committed?.replyId
}
