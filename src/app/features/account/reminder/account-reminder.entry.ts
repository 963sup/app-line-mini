import { lazy } from 'react'

export const SourceReminderDisclosure = lazy(async () => ({
  default: (await import('./account-source-reminder.view')).SourceReminderDisclosure,
}))
export const SourceReminderList = lazy(async () => ({
  default: (await import('./account-source-reminder.view')).SourceReminderList,
}))
