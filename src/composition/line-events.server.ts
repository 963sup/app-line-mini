import { lineAccountRegistration } from './line-account-registration.server.ts'
import { registeredEntries, type ChatRegistration } from '../integrations/line/messaging/events/registrations.ts'

const modules = import.meta.glob<ChatRegistration>('../contexts/*/adapters/in/*.line.ts', { eager: true })
export const chatEntries = (base: string) => registeredEntries([...Object.values(modules), ...lineAccountRegistration(__LINE_LOCAL_MOCK__)], base, __LINE_LOCAL_MOCK__)
