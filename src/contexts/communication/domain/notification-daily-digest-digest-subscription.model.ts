import {
  canAdvanceVersion,
  isImmediateVersionSuccessor,
} from '../../../core/resource/resource-version.core.ts'
import { nextDigestSlot } from './notification-daily-digest-digest-window.model.ts'

type DigestIntent =
  | { action: 'conversation-digest-settings' }
  | {
      action: 'conversation-set-digest'
      policyId: string
      version: number
      recipient: string | null
      notice?: string
    }

/**
 * Only the policy owner may change a subscription. Within that policy, a retry one version behind
 * succeeds without a write only if its requested settings already match.
 */
export function decideDigestSubscription<
  T extends {
    policy: { subject: string; id: string; expiresAt: number }
    digestVersion?: number
    digest?: { notice: string; recipient: string; nextAt: number; since: number }
  },
>(record: T, subject: string, input: DigestIntent, now: number) {
  const { action } = input
  if (record.policy.subject !== subject) return { status: 'forbidden' } as const
  const version = record.digestVersion ?? 0
  if (action === 'conversation-digest-settings')
    return {
      status: 'ok',
      policyId: record.policy.id,
      version,
      nextAt: record.digest?.nextAt ?? null,
    } as const
  if (record.policy.id !== input.policyId) return { status: 'conflict' } as const
  if (input.recipient && !input.notice) return { status: 'invalid' } as const
  const same =
    (record.digest?.recipient ?? null) === input.recipient &&
    (!input.recipient || input.notice === record.digest?.notice)
  if (version !== input.version && !(isImmediateVersionSuccessor(version, input.version) && same))
    return { status: 'conflict' } as const
  if (!same) {
    if (!canAdvanceVersion(version)) return { status: 'conflict' } as const
    const nextAt = nextDigestSlot(now)
    if (input.recipient && nextAt >= record.policy.expiresAt) return { status: 'invalid' } as const
    const next = { ...record, digestVersion: version + 1 }
    if (input.recipient)
      next.digest = { notice: input.notice!, recipient: input.recipient, nextAt, since: now }
    else delete next.digest
    return { status: 'ok', record: next } as const
  }
  return { status: 'ok' } as const
}
