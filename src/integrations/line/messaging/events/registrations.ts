import type { ChatEntry } from './events.ts'

export type ChatRegistration = { productionEnabled?: boolean; entry(base: string): ChatEntry }

export function registeredEntries(modules: ChatRegistration[], base: string, preview: boolean) {
  return modules.filter(module => preview || module.productionEnabled === true).map(module => module.entry(base))
}
