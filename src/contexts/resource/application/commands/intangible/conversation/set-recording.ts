import type { Conversation } from '../../../../domain/intangible/conversation/conversation.ts'

/** Pause intake only. Keep the original authorization, retention deadline and unsend processing. */
export async function setRecording(
  input: { actor: string; enabled: boolean; at: number; eventId: string },
  ports: {
    read: () => Promise<Conversation | undefined>
    permitted: (record: Conversation, actor: string) => Promise<boolean>
    save: (record: Conversation) => void
    now: () => number
  },
) {
  const record = await ports.read()
  const { actor, enabled, at, eventId } = input
  if (!record) return 'missing'
  const { policy } = record
  const now = ports.now()
  if (
    !actor ||
    !eventId ||
    !Number.isSafeInteger(at) ||
    at < policy.startedAt ||
    at > now ||
    now >= policy.expiresAt ||
    !(await ports.permitted(record, actor))
  )
    return 'denied'
  const last = policy.recording
  if (last && (at < last.at || (at === last.at && (!last.enabled || enabled))))
    return last.eventId === eventId && last.actor === actor && last.enabled === enabled
      ? 'replay'
      : 'stale'
  ports.save({ ...record, policy: { ...policy, recording: input }, revision: record.revision + 1 })
  return 'ok'
}
