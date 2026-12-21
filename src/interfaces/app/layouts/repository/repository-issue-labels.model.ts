import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { IssueView } from '../../../../contexts/collaboration/contracts/repository-client.api'

export const issueLabels = {
  all: m.issues_nav,
  assigned: m.assigned_to_me,
  created: m.created_by_me_nav,
  mentioned: m.mentioned_nav,
  recent: m.recent_activity,
} satisfies Record<IssueView, () => string>
