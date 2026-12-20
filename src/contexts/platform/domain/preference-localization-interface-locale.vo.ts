/** Supported account-level presentation preferences. Missing preferences are not inferred or persisted. */
export const interfaceLocales = ['zh-TW', 'en'] as const
export type InterfaceLocale = (typeof interfaceLocales)[number]

export function isInterfaceLocale(value: unknown): value is InterfaceLocale {
  return value === 'zh-TW' || value === 'en'
}

export type InterfaceLocaleCommand = {
  action: 'set-interface-locale'
  expectedSubject: string
  locale: InterfaceLocale
}

export function canSetInterfaceLocale(subject: string, expectedSubject: string, locale: unknown) {
  return subject === expectedSubject && isInterfaceLocale(locale)
}
