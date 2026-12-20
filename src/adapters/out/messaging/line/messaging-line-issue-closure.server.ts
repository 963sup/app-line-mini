import { repositoryPath } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'
import type { LineGroupClosure } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'

/** Translate one authorized closure without changing the persisted retry key, guard or bilingual payload. */
export function stageIssueClosure(
  notification: LineGroupClosure,
  ports: {
    miniAppUrl: () => string
    lineMessage: (locale: 'zh-TW' | 'en', key: 'line_issue_closed') => string
    deliveryRetryKey: (parts: ReadonlyArray<string>) => string
    stage: (
      key: string,
      request: { to: string; messages: Array<{ type: 'text'; text: string }> },
      guard: string,
    ) => void
  },
) {
  const url = ports.miniAppUrl() + repositoryPath(notification) + '/issues/' + notification.number
  const text = [
    ports.lineMessage('zh-TW', 'line_issue_closed'),
    ports.lineMessage('en', 'line_issue_closed'),
    url,
  ].join('\n')
  ports.stage(
    ports.deliveryRetryKey([notification.eventId, notification.revision]),
    { to: notification.groupId, messages: [{ type: 'text', text }] },
    notification.repositoryId + ':' + notification.revision,
  )
}
