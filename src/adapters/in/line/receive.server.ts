import { isInputRecord as object } from '../../../core/operation/record.ts'
import { identifyGroupCommand } from './group-events.ts'
import { parseWebhook } from './payload.ts'
import type { WebhookBatch } from './payload.ts'

/** Verify before decoding. Channel-specific jobs stay opaque to the ingress coordinator. */
export function createLineReceiver<
  TEntry,
  TBatch extends { jobs: ReadonlyArray<unknown>; ignored: number },
>(
  signedBody: (request: Request, secret: string) => Promise<{ error: number } | { value: unknown }>,
  selectEvents: (payload: WebhookBatch, entries: ReadonlyArray<TEntry>) => Promise<TBatch | null>,
) {
  return async function receive(
    request: Request,
    secret: string,
    entries: ReadonlyArray<TEntry>,
    accept: (batch: TBatch) => void | Promise<void>,
    onSignedEvents?: (payload: WebhookBatch) => Promise<void>,
    onConversationEvents?: (payload: WebhookBatch) => Promise<void | (() => Promise<void>)>,
  ) {
    const body = await signedBody(request, secret)
    if ('error' in body) return new Response(null, { status: body.error })
    const payload = parseWebhook(body.value)
    if (!payload) return new Response(null, { status: 400 })
    // 離群是授權邊界；先提交再允許同批任何外部呼叫。平台重送沿用單調遞增的離群時間。
    const departures = payload.events.filter((event) => event.type === 'leave')
    if (departures.length && onSignedEvents)
      await onSignedEvents({ ...payload, events: departures })
    const batch = await selectEvents(payload, entries)
    if (!batch) return new Response(null, { status: 400 })
    if (batch.jobs.length) await accept(batch)
    const immediate = payload.events.filter(
      (event) =>
        event.type === 'message' &&
        object(event.source) &&
        event.source.type === 'group' &&
        object(event.message) &&
        event.message.text === identifyGroupCommand,
    )
    const remaining = payload.events.filter(
      (event) => event.type !== 'leave' && !immediate.includes(event),
    )
    const raw = onConversationEvents && parseWebhook(body.value, true)
    const processSources = raw && (await onConversationEvents(raw))
    // 來源交易已提交，群組識別可以在耗時推論之前回覆。
    if (immediate.length) await onSignedEvents?.({ ...payload, events: immediate })
    await processSources?.()
    if (remaining.length) await onSignedEvents?.({ ...payload, events: remaining })
    if (batch.ignored) console.info('LINE events unmatched by ChatEntry', batch.ignored)
    return new Response(null, { status: 200 })
  }
}

/** Reserved message buttons must not be consumed by account registration. */
export function reservedMenuReplies(
  menus: ReadonlyArray<{
    definition: { areas: ReadonlyArray<{ action: { type?: string; text?: string } }> }
  }>,
) {
  const unavailable = new Set(
    menus.flatMap(({ definition }) =>
      definition.areas.flatMap(({ action }) =>
        action.type === 'message' && action.text ? [action.text] : [],
      ),
    ),
  )
  return {
    unavailable,
    entries: [...unavailable].map((text) => ({
      inlineReply: true as const,
      text,
      conversations: ['user'] as const,
      publicReply: text + '，請留意後續公告。',
    })),
  }
}

/** All three consumers receive the same verified, addressed batch in protocol order. */
export async function receiveSignedEvents(
  batch: WebhookBatch,
  handlers: {
    registration: (batch: WebhookBatch) => Promise<void>
    trial: (batch: WebhookBatch) => Promise<void>
    group: (batch: WebhookBatch) => Promise<void>
  },
) {
  await handlers.registration(batch)
  await handlers.trial(batch)
  await handlers.group(batch)
}
