export function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export type WebhookBatch = { destination: string; events: Array<Record<string, unknown>> }

export function parseWebhook(value: unknown, includeUnaddressed = false): WebhookBatch | undefined {
  if (
    !object(value) ||
    typeof value.destination !== 'string' ||
    !value.destination ||
    !Array.isArray(value.events)
  )
    return undefined
  const events: Array<Record<string, unknown>> = []
  for (const event of value.events) {
    if (!object(event) || typeof event.type !== 'string') return undefined
    const addressed = includeUnaddressed ? event : addressedEvent(event)
    if (addressed) events.push(addressed)
  }
  return { destination: value.destination, events }
}

function addressedEvent(event: Record<string, unknown>) {
  if (
    !object(event.source) ||
    (event.source.type !== 'group' && event.source.type !== 'room') ||
    (event.type !== 'message' && event.type !== 'messageEdited')
  )
    return event

  const message = event.message
  if (
    !object(message) ||
    message.type !== 'text' ||
    typeof message.text !== 'string' ||
    !object(message.mention) ||
    !Array.isArray(message.mention.mentionees)
  )
    return undefined

  const text = message.text
  const ranges = message.mention.mentionees
    .flatMap((mention: unknown) => {
      if (
        !object(mention) ||
        mention.type !== 'user' ||
        mention.isSelf !== true ||
        typeof mention.index !== 'number' ||
        typeof mention.length !== 'number' ||
        !Number.isSafeInteger(mention.index) ||
        !Number.isSafeInteger(mention.length) ||
        mention.index < 0 ||
        mention.length < 1 ||
        mention.index + mention.length > text.length
      )
        return []
      return [{ start: mention.index, end: mention.index + mention.length }]
    })
    .sort((a, b) => a.start - b.start)
  if (!ranges.length) return undefined

  let command = ''
  let end = 0
  for (const range of ranges) {
    if (range.start > end) command += text.slice(end, range.start)
    end = Math.max(end, range.end)
  }
  return { ...event, message: { ...message, text: (command + text.slice(end)).trim() } }
}
