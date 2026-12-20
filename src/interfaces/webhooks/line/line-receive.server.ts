import { isInputRecord } from '../../../core/operation/operation-record.core.ts'
import {
  isBindingRequest,
  isRecordingCommand,
} from '../../../contexts/communication/adapters/inbound/line/line-group-events.adapter.ts'
import {
  addressedEvent,
  parseWebhook,
} from '../../../contexts/communication/adapters/inbound/line/line-payload.adapter.ts'
import type { WebhookBatch } from '../../../contexts/communication/adapters/inbound/line/line-payload.adapter.ts'

/** Verify before decoding. Channel-specific jobs stay opaque to the ingress coordinator. */
export function createLineReceiver<
  TEntry,
  TBatch extends { jobs: ReadonlyArray<unknown>; ignored: number },
>(
  signedBody: (request: Request, secret: string) => Promise<{ error: number } | { value: unknown }>,
  selectEvents: (payload: WebhookBatch, entries: ReadonlyArray<TEntry>) => TBatch | null,
) {
  return async function receive(
    request: Request,
    secret: string,
    entries: ReadonlyArray<TEntry>,
    accept: (batch: TBatch) => void | Promise<void>,
    onSignedEvents?: (payload: WebhookBatch) => Promise<void>,
    onConversationEvents?: (payload: WebhookBatch) => Promise<void | (() => Promise<void>)>,
    guide?: (destination: string, event: Record<string, unknown>) => Promise<boolean>,
  ) {
    const body = await signedBody(request, secret)
    if ('error' in body) return new Response(null, { status: body.error })
    const raw = parseWebhook(body.value, true)
    if (!raw) return new Response(null, { status: 400 })
    const payload: WebhookBatch = { destination: raw.destination, events: [] }
    // 離群是授權邊界；先提交再允許同批任何外部呼叫。平台重送沿用單調遞增的離群時間。
    const departures = raw.events.filter((event) => event.type === 'leave')
    if (departures.length && onSignedEvents)
      await onSignedEvents({ ...payload, events: departures })
    const guided = new Set<Record<string, unknown>>()
    const controls = new Map<number, Record<string, unknown>>()
    for (const [index, source] of raw.events.entries()) {
      const event = addressedEvent(source)
      if (!event) continue
      if (guide && (await guide(raw.destination, event))) {
        guided.add(source)
        continue
      }
      if (
        event.type === 'message' &&
        isInputRecord(event.source) &&
        event.source.type === 'group' &&
        isInputRecord(event.message) &&
        isRecordingCommand(event.message.text)
      ) {
        controls.set(index, event)
      } else payload.events.push(event)
    }
    const privateEvents = (batch: WebhookBatch) => ({
      ...batch,
      events: batch.events.filter(
        (event) => isInputRecord(event.source) && event.source.type === 'user',
      ),
    })
    const batch = selectEvents(privateEvents(payload), entries)
    if (!batch) return new Response(null, { status: 400 })
    if (batch.jobs.length) await accept(batch)
    const immediate = payload.events.filter(
      (event) =>
        event.type === 'message' &&
        isInputRecord(event.source) &&
        event.source.type === 'group' &&
        isInputRecord(event.message) &&
        isBindingRequest(event.message.text),
    )
    const remaining = payload.events.filter(
      (event) => event.type !== 'leave' && !immediate.includes(event),
    )
    // Commit each segment under its own recording state. Delay inference until all removals have committed.
    const pending: Array<() => Promise<void>> = []
    let start = 0
    async function collect(events: WebhookBatch['events']) {
      events = events.filter((event) => !guided.has(event))
      if (!events.length) return
      const process = await onConversationEvents?.({ destination: payload.destination, events })
      if (process) pending.push(process)
    }
    for (const [index, event] of controls) {
      await collect(raw.events.slice(start, index))
      await onSignedEvents?.({ destination: payload.destination, events: [event] })
      start = index + 1
    }
    await collect(raw.events.slice(start))
    // 來源交易已提交，綁定引導可以在耗時推論之前回覆。
    if (immediate.length) await onSignedEvents?.({ ...payload, events: immediate })
    for (const process of pending) await process()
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

/** Personal consumers only receive user events. Group handling retains lifecycle events. */
export async function receiveSignedEvents(
  batch: WebhookBatch,
  handlers: {
    registration: (batch: WebhookBatch) => Promise<void>
    trial: (batch: WebhookBatch) => Promise<void>
    group: (batch: WebhookBatch) => Promise<void>
  },
) {
  const personal = {
    ...batch,
    events: batch.events.filter(
      (event) => isInputRecord(event.source) && event.source.type === 'user',
    ),
  }
  if (personal.events.length) {
    await handlers.registration(personal)
    await handlers.trial(personal)
  }
  await handlers.group(batch)
}
