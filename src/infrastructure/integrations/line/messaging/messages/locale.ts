import zh from '../../../../../../messages/zh-TW.json' with { type: 'json' }
import en from '../../../../../../messages/en.json' with { type: 'json' }
import type { InterfaceLocale } from '../../../../../contexts/account/contracts/index.ts'

type LineMessageKey = Extract<keyof typeof zh & keyof typeof en, `line_${string}`>

/** LINE transport uses the same catalogs as Paraglide, with an explicit delivery locale.
 * No cookie, request-local state or user content determines the selected translation.
 */
export function lineMessage(locale: InterfaceLocale, key: LineMessageKey): string {
  return (locale === 'en' ? en : zh)[key]
}
