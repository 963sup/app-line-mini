import { lazy } from 'react'

export const SourceReminderDisclosure = lazy(async () => ({
  default: (await import('./source-reminder')).SourceReminderDisclosure,
}))
export const SourceReminderList = lazy(async () => ({
  default: (await import('./source-reminder')).SourceReminderList,
}))
