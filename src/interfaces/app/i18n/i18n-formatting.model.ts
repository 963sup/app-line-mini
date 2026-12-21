import { getLocale } from './generated/runtime.js'
import * as m from './generated/messages.js'

/** Display complete hours and minutes without rounding up or wrapping at midnight. */
export function formatDuration(ms: number) {
  const minutes = Math.floor(ms / 60_000)
  return m.duration_hours_minutes({ hours: Math.floor(minutes / 60), minutes: minutes % 60 })
}

/** UI-only date formatting; call at render time to resolve the current request or browser locale. */
export function formatDate(value: number | Date, options?: Intl.DateTimeFormatOptions): string {
  return new Date(value).toLocaleDateString(getLocale(), options)
}

/** Keep the caller's time zone and options; changing language never changes business date boundaries. */
export function formatDateTime(value: number | Date, options?: Intl.DateTimeFormatOptions): string {
  return new Date(value).toLocaleString(getLocale(), options)
}

export function formatTime(value: number | Date, options?: Intl.DateTimeFormatOptions): string {
  return new Date(value).toLocaleTimeString(getLocale(), options)
}

/** Localize presentation only; values and currency codes remain source-owned. */
export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(getLocale(), options).format(value)
}

/** Display a monetary amount in its original currency; callers supply the source-defined units. */
export function currencyFormatter(currency: string): Intl.NumberFormat {
  return new Intl.NumberFormat(getLocale(), {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
  })
}
