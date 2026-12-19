import type { TransactionScope } from '../../../../../../core/transaction/scope.ts'
import type { UnitOfWork } from '../../../../../../core/transaction/unit-of-work.ts'

import type { ChatLinkStore } from '../../ports/out/identity/chat-link.ts'

type Ports = {
  unit: UnitOfWork
  store: (scope: TransactionScope) => ChatLinkStore
  clock: () => number
  secret: () => string
  digest: (value: string) => string
}
export type LinkIntent =
  | { kind: 'begin'; subject: string; observed: number }
  | { kind: 'unlink'; subject: string; observed: number }
  | { kind: 'confirm'; subject: string; observed: number; code: string }
  | { kind: 'present'; chat: string; code: string }
  | { kind: 'stop'; chat: string; observed: number }

const lifetime = 300000
/** A challenge proves possession of neither account on its own. Only the original
 * signed LINE account can finish the return trip from the private bot chat. */
export function changeChatLink(bot: string, input: LinkIntent, ports: Ports) {
  const secret = ports.secret()
  return ports.unit.run(async (scope) => {
    const store = ports.store(scope)
    const current =
      'subject' in input
        ? await store.account(input.subject)
        : input.kind === 'present'
          ? await store.challenge(ports.digest(input.code))
          : await store.byChat(bot, input.chat)
    const now = ports.clock()
    if ('subject' in input) {
      if (
        !Number.isSafeInteger(input.observed) ||
        input.observed > now ||
        now - input.observed >= lifetime ||
        (current && current.changed >= input.observed) ||
        !(await store.active(input.subject))
      )
        return
      const base = { subject: input.subject, bot, changed: input.observed }
      if (input.kind === 'unlink') {
        await store.save({ ...base, state: 'closed' })
        return { kind: 'closed' } as const
      }
      if (input.kind === 'begin') {
        if (current?.state === 'linked') return
        await store.save({
          ...base,
          state: 'issued',
          expires: input.observed + lifetime,
          challenge: ports.digest(secret),
        })
        return { kind: 'issued', secret } as const
      }
      if (
        current?.state !== 'pending' ||
        current.bot !== bot ||
        current.expires <= now ||
        current.confirmation !== ports.digest(input.code)
      )
        return
      const owner = await store.byChat(bot, current.chat)
      if (owner?.subject !== input.subject || owner.state !== 'pending') return
      await store.save({
        ...base,
        state: 'linked',
        chat: current.chat,
        generation: ports.digest(secret),
      })
      return { kind: 'linked' } as const
    }
    if (!current || current.bot !== bot) return
    if (input.kind === 'stop') {
      if (
        !('chat' in current) ||
        current.chat !== input.chat ||
        !Number.isSafeInteger(input.observed) ||
        input.observed + 999 < current.changed ||
        input.observed > now + 30000
      )
        return
      await store.save({
        subject: current.subject,
        bot,
        state: 'closed',
        changed: Math.max(now, current.changed),
      })
      return { kind: 'closed' } as const
    }
    if (
      current.state !== 'issued' ||
      current.expires <= now ||
      current.challenge !== ports.digest(input.code) ||
      !(await store.active(current.subject))
    )
      return
    const owner = await store.byChat(bot, input.chat)
    if (owner && !(owner.state === 'pending' && owner.expires <= now)) return
    await store.save({
      subject: current.subject,
      bot,
      state: 'pending',
      chat: input.chat,
      expires: current.expires,
      changed: current.changed,
      confirmation: ports.digest(secret),
    })
    return { kind: 'pending', secret } as const
  })
}

/** A linked chat is only an identity lookup. Authorize resource operations separately. */
export async function resolveChatSubject(
  bot: string,
  chat: string,
  ports: {
    read: (
      inspect: (store: Pick<ChatLinkStore, 'byChat' | 'active'>) => Promise<string | undefined>,
    ) => Promise<string | undefined>
    enabled: (subject: string) => Promise<boolean>
  },
) {
  const subject = await ports.read(async (store) => {
    const link = await store.byChat(bot, chat)
    if (link?.state !== 'linked' || link.bot !== bot || link.chat !== chat) return
    return (await store.active(link.subject)) ? link.subject : undefined
  })
  if (subject && (await ports.enabled(subject))) return { subject }
}
