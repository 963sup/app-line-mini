import {
  privateCommandHelp,
  privateIntentRegistry,
} from '../../../contexts/communication/adapters/inbound/line/line-command-help.adapter.ts'
import type { ChatEntry } from '../../../infrastructure/integrations/line/messaging/events/line-events.protocol.ts'
import { nativeMenus } from '../../../infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol.ts'
import { reservedMenuReplies } from '../../../interfaces/webhooks/line/line-receive.server.ts'
import {
  miniAppUrl,
  participationPath,
} from '../../../infrastructure/integrations/line/mini-app/line-url.protocol.ts'

export function lineEntries() {
  const reserved = reservedMenuReplies(nativeMenus('https://miniapp.line.me'))
  const entries: Array<ChatEntry> = [
    ...privateCommandHelp(privateIntentRegistry(miniAppUrl(), participationPath)),
    ...reserved.entries,
  ]
  return { entries, unavailable: reserved.unavailable }
}
