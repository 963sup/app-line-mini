import { getLocale, setLocale } from './generated/runtime.js'
import type { Locale } from './generated/runtime.js'

const explicitChoice = 'APP_LOCALE_EXPLICIT'

/** Map only supported device languages; an unsupported language falls back to normal resolution. */
export function supportedDeviceLocale(value: string): Locale | undefined {
  const language = value.toLowerCase().replaceAll('_', '-')
  if (
    language === 'zh' ||
    language === 'zh-tw' ||
    language === 'zh-hant' ||
    language.startsWith('zh-hant-') ||
    language === 'zh-hk' ||
    language === 'zh-mo'
  )
    return 'zh-TW'
  if (language === 'en' || language.startsWith('en-')) return 'en'
}

/** Explicit language selection reloads the current route and persists through Paraglide's cookie. */
export function chooseLocale(locale: Locale) {
  document.cookie =
    explicitChoice +
    '=1; path=/; max-age=34560000; samesite=lax' +
    (location.protocol === 'https:' ? '; secure' : '')
  return setLocale(locale)
}

/** Apply a confirmed account preference without writing back or guessing a preference. */
export async function applyAccountLocale(locale: Locale) {
  if (locale !== getLocale()) await chooseLocale(locale)
}

/** Apply the LINE hint only after authentication succeeds; never override an explicit choice. */
export function applyLineLocale(language: string) {
  const locale = supportedDeviceLocale(language)
  if (
    !locale ||
    locale === getLocale() ||
    document.cookie.split(';').some((part) => part.trim() === explicitChoice + '=1')
  )
    return
  return setLocale(locale)
}
