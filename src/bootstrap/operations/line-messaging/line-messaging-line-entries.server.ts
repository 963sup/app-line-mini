import { privateAttendanceEntries } from '../../../contexts/operations/adapters/inbound/line/line-attendance.adapter.ts'
import {
  managementEntries,
  privateCommandHelp,
} from '../../../contexts/communication/adapters/inbound/line/line-command-help.adapter.ts'
import { notificationSettings } from '../../../infrastructure/integrations/line/messaging/messages/line-notification-settings.protocol.ts'
import type { ChatEntry } from '../../../infrastructure/integrations/line/messaging/events/line-events.protocol.ts'
import { nativeMenus } from '../../../infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol.ts'
import { reservedMenuReplies } from '../../../contexts/communication/adapters/inbound/line/line-receive.server.ts'
import {
  miniAppUrl,
  participationUrl,
} from '../../../infrastructure/integrations/line/mini-app/line-url.protocol.ts'

export function lineEntries() {
  const reserved = reservedMenuReplies(nativeMenus('https://miniapp.line.me'))
  const entries: Array<ChatEntry> = [
    privateCommandHelp(),
    ...managementEntries(miniAppUrl()),
    ...privateAttendanceEntries(participationUrl),
    notificationSettings(),
    ...reserved.entries,
  ]
  return { entries, unavailable: reserved.unavailable }
}
