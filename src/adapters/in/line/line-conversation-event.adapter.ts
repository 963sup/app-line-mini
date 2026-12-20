import type { ConversationEvent } from '../../../contexts/communication/contracts/channel-public.api.ts'
import { isInputRecord } from '../../../core/operation/operation-record.core.ts'
import type { WebhookBatch } from './line-payload.adapter.ts'

/** 收集入口使用驗簽後的事件；群組命令仍使用原有的標註過濾。 */
export function conversationEvents(payload: WebhookBatch) {
  const events: Array<{ groupId: string; event: ConversationEvent }> = []
  for (const entry of payload.events) {
    if (entry.mode !== 'active' || !isInputRecord(entry.source) || entry.source.type !== 'group')
      continue
    const { groupId, userId } = entry.source
    if (
      typeof groupId !== 'string' ||
      !/^C[0-9a-f]{32}$/i.test(groupId) ||
      typeof entry.timestamp !== 'number' ||
      !Number.isSafeInteger(entry.timestamp)
    )
      continue
    const at = entry.timestamp
    const message = entry.type === 'unsend' ? entry.unsend : entry.message
    if (!isInputRecord(message)) continue
    const id = entry.type === 'unsend' ? message.messageId : message.id
    if (typeof id !== 'string' || !/^[a-z0-9_-]{1,128}$/i.test(id)) continue
    if (entry.type === 'unsend') events.push({ groupId, event: { kind: 'remove', id, at } })
    const author = typeof userId === 'string' && /^U[0-9a-f]{32}$/i.test(userId) ? userId : ''
    if (
      entry.type === 'message' &&
      (message.type === 'image' || message.type === 'audio' || message.type === 'file')
    ) {
      const name = typeof message.fileName === 'string' ? message.fileName.trim().slice(0, 255) : ''
      const attachment = message.type === 'file' && /\.pdf$/i.test(name) ? 'pdf' : message.type
      const text =
        attachment === 'image'
          ? 'LINE 圖片'
          : attachment === 'audio'
            ? 'LINE 語音'
            : name || 'LINE 檔案'
      events.push({
        groupId,
        event: {
          kind: 'message',
          id,
          at,
          author,
          text,
          attachment,
          ...(message.type === 'file' &&
            typeof message.fileSize === 'number' &&
            Number.isSafeInteger(message.fileSize) &&
            message.fileSize >= 0 && { fileSize: message.fileSize }),
          ...(message.type === 'audio' &&
            typeof message.duration === 'number' &&
            Number.isSafeInteger(message.duration) &&
            message.duration >= 0 && { durationMs: message.duration }),
          ...(isInputRecord(message.contentProvider) &&
            message.contentProvider.type !== 'line' && { externalContent: true as const }),
        },
      })
    }
    if (
      (entry.type === 'message' || entry.type === 'messageEdited') &&
      message.type === 'text' &&
      typeof message.text === 'string'
    ) {
      events.push({
        groupId,
        event: {
          kind: entry.type === 'message' ? 'message' : 'edit',
          id,
          at,
          author,
          text: message.mention ? '' : message.text,
        },
      })
    }
  }
  return events
}
