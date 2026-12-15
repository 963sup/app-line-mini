import type { messagingApi } from '@line/bot-sdk'

/** Official single-bubble container; payload limits are validated at the send boundary. */
export type FlexBubble = messagingApi.FlexBubble

/** The caller supplies a summary that every participant in the chat may read. */
export function summaryBubble(summary: string, uri?: string): messagingApi.FlexMessage {
  return {
    type: 'flex',
    altText: Array.from(summary).slice(0, 400).join(''),
    contents: {
      type: 'bubble',
      ...(uri ? { action: { type: 'uri', uri } as const } : {}),
      body: {
        type: 'box',
        layout: 'vertical',
        contents: [{ type: 'text', text: summary, wrap: true }],
      },
    },
  }
}
