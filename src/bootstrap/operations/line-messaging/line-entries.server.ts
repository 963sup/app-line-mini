import { privateAttendanceEntries } from '../../../adapters/in/line/attendance.ts'
import { managementEntries, privateCommandHelp } from '../../../adapters/in/line/command-help.ts'
import { notificationSettings } from '../../../infrastructure/integrations/line/messaging/messages/notification-settings.ts'
import type { ChatEntry } from '../../../infrastructure/integrations/line/messaging/events/events.ts'
import { nativeMenus } from '../../../infrastructure/integrations/line/messaging/rich-menu/grid.ts'
import { reservedMenuReplies } from '../../../adapters/in/line/receive.server.ts'
import {
  miniAppUrl,
  participationUrl,
} from '../../../infrastructure/integrations/line/mini-app/url.ts'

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
