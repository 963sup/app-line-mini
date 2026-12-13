import { isResourceField } from '../../../../../core/resource/input.ts'
import type { InteractionIntent } from '../../../../../contexts/interaction/contracts/index.ts'

export function resolveLineCommand(text: string): InteractionIntent | undefined {
  const [command, target, extra] = text.trim().split(/\s+/, 3)
  if (extra || (target && !isResourceField(target))) return
  switch (command) {
    case '簽到':
      return { capability: 'check-in-out', action: 'check-in', target }
    case '簽退':
      return { capability: 'check-in-out', action: 'check-out', target }
  }
}
