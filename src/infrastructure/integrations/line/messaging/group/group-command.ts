import { isResourceField } from '../../../../../core/resource/input.ts'
import type { GroupCheckInIntent } from '../../../../../contexts/repository/contracts/index.ts'

export function resolveLineCommand(text: string): GroupCheckInIntent | undefined {
  const [command, target, extra] = text.trim().split(/\s+/, 3)
  if (extra || (target && !isResourceField(target))) return
  switch (command) {
    case '簽到':
      return { capability: 'check-in-out', action: 'check-in', target }
    case '簽退':
      return { capability: 'check-in-out', action: 'check-out', target }
  }
}
