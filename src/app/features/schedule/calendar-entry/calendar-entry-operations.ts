import {
  contract,
  type CalendarEntryOperation,
} from '../../../../contexts/schedule/contracts/operations/calendar-entry/calendar-entry.contract'

type Kind = CalendarEntryOperation['kind']
export const calendarEntryResources = {
  event: 'schedule.calendarEvent',
  reminder: 'schedule.reminder',
} as const
type Resource = typeof calendarEntryResources
type OperationIds = {
  [K in Kind]: {
    [A in Extract<CalendarEntryOperation, { kind: K }>['action']]: `${Resource[K]}.${A}`
  }
}

const { actions } = contract

/** The direct controls cover exactly the source actions for each calendar resource. */
export const calendarEntryOperations = {
  event: {
    list: actions.listEvent.operationId,
    create: actions.createEvent.operationId,
    reschedule: actions.rescheduleEvent.operationId,
    cancel: actions.cancelEvent.operationId,
  },
  reminder: {
    list: actions.listReminder.operationId,
    create: actions.createReminder.operationId,
    reschedule: actions.rescheduleReminder.operationId,
    cancel: actions.cancelReminder.operationId,
    complete: actions.completeReminder.operationId,
  },
} satisfies OperationIds
