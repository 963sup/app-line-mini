import { signedBody } from './signed-body.server.ts'
import { selectEvents } from '../events/events.ts'
import type { Batch, ChatEntry } from '../events/events.ts'

import { identifyGroupCommand } from '../group/group-events.ts'
import { object, parseWebhook } from './payload.ts'
import type { WebhookBatch } from './payload.ts'

export async function receive(
  request: Request,
  secret: string,
  entries: ReadonlyArray<ChatEntry>,
  accept: (batch: Batch) => void | Promise<void>,
  onSignedEvents?: (payload: WebhookBatch) => Promise<void>,
  onConversationEvents?: (payload: WebhookBatch) => Promise<void | (() => Promise<void>)>,
) {
  const body = await signedBody(request, secret)
  if (body.error) return new Response(null, { status: body.error })
  const payload = parseWebhook(body.value)
  if (!payload) return new Response(null, { status: 400 })
  // 離群是授權邊界；先提交再允許同批任何外部呼叫。平台重送沿用單調遞增的離群時間。
  const departures = payload.events.filter((event) => event.type === 'leave')
  if (departures.length && onSignedEvents) await onSignedEvents({ ...payload, events: departures })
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
