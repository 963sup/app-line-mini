import { naturalQuestion } from './line-natural-question.adapter.ts'
import { isResourceField } from '../../../../../core/resource/resource-input.core.ts'
import type { GroupCheckInIntent } from '../../../../operations/contracts/workforce-public.api.ts'

function resolveLineCommand(text: string): GroupCheckInIntent | undefined {
  const [command, target, extra] = text.trim().split(/\s+/, 3)
  if (extra || (target && !isResourceField(target))) return
  switch (command) {
    case '休息':
      return { capability: 'check-in-out', action: 'break', target }
    case '取消移動':
      return { capability: 'check-in-out', action: 'cancel-movement', target }
    case '移動':
      return { capability: 'check-in-out', action: 'movement', target }
    case '簽到':
      return { capability: 'check-in-out', action: 'check-in', target }
    case '簽退':
      return { capability: 'check-in-out', action: 'check-out', target }
  }
}

/** Interpret only a signed, mention-filtered group message. Never return private content to the group. */
export function conversationCommand(text: string, addressed = false) {
  const question =
    /^問答[：:]\s*(.{1,300})$/u.exec(text)?.[1]?.trim() ?? naturalQuestion(text, addressed)
  if (text !== '群組摘要' && !question) return
  return {
    question,
    acknowledgement(accepted: boolean) {
      if (question) return accepted ? '回答已私訊。' : '無可提供的回答。'
      return accepted ? '摘要已私訊。' : '目前無法提供群組摘要。'
    },
  }
}

/** Ignore unrelated chat text before opening transaction resources. */
export async function receiveCheckIn(
  text: string,
  handle: (command: GroupCheckInIntent) => Promise<string | undefined>,
) {
  const command = resolveLineCommand(text)
  if (command) return handle(command)
}
