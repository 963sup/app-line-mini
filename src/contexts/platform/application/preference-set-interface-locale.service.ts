import { canSetInterfaceLocale } from '../domain/preference-localization-interface-locale.model.ts'
import type {
  InterfaceLocale,
  InterfaceLocaleCommand,
} from '../domain/preference-localization-interface-locale.model.ts'

export async function setInterfaceLocale(
  subject: string,
  command: InterfaceLocaleCommand,
  write: (
    uid: string,
    locale: InterfaceLocale,
  ) => Promise<{ status: 'not-found' } | { status: 'ok' }>,
) {
  if (!canSetInterfaceLocale(subject, command.expectedSubject, command.locale))
    return { status: 'forbidden' } as const
  return write(subject, command.locale)
}
