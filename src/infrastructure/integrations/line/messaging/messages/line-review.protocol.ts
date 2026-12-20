import type { messagingApi } from '@line/bot-sdk'

/** One private review prompt. Opaque postbacks locate intent only, never grant authority. */
export function reviewPrompt(text: string, yes: string, no: string) {
  if (
    !text.trim() ||
    text.length > 5000 ||
    yes === no ||
    [yes, no].some((data) => !data.trim() || data.length > 300)
  )
    throw new RangeError('Invalid LINE review prompt')
  return {
    type: 'text',
    text,
    quickReply: {
      items: [
        { type: 'action', action: { type: 'postback', label: 'YES', data: yes } },
        { type: 'action', action: { type: 'postback', label: 'NO', data: no } },
      ],
    },
  } satisfies messagingApi.TextMessage
}
