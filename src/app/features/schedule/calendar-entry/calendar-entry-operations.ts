import {
  contract,
  type CalendarEntryOperation,
} from '../../../../contexts/schedule/contracts/operations/calendar-entry/calendar-entry.contract'
import { calendarEntryResources } from '../../../../contexts/schedule/contracts/client'

type Kind = CalendarEntryOperation['kind']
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
