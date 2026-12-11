export type Appointment = {
  id: string
  version: number
  title: string
  startsAt: number
  endsAt: number
  state: 'scheduled' | 'cancelled'
}

export type AppointmentReference = { ownerId: string; repositoryId: string; id: string }

export type AppointmentCommand = { ownerId: string; repositoryId?: string; id: string } & (
  | { action: 'read' }
  | { action: 'schedule'; title: string; startsAt: number; endsAt: number }
  | { action: 'reschedule'; version: number; title?: string; startsAt: number; endsAt: number }
  | { action: 'cancel'; version: number }
)

function validInterval(startsAt: number, endsAt: number) {
  return (
    Number.isSafeInteger(startsAt) &&
    Number.isSafeInteger(endsAt) &&
    Math.abs(startsAt) <= 8_640_000_000_000_000 &&
    Math.abs(endsAt) <= 8_640_000_000_000_000 &&
    startsAt < endsAt
  )
}

/** Uses a versioned state transition for edits and cancellation within the appointment's source scope. */
export function changeAppointment(
  current: Appointment | undefined,
  command: Exclude<AppointmentCommand, { action: 'read' }>,
): Appointment | undefined {
  if (command.action === 'schedule') {
    if (!validInterval(command.startsAt, command.endsAt)) return
    if (current)
      return current.state === 'scheduled' &&
        current.title === command.title &&
        current.startsAt === command.startsAt &&
        current.endsAt === command.endsAt
        ? current
        : undefined
    return {
      id: command.id,
      title: command.title,
      startsAt: command.startsAt,
      endsAt: command.endsAt,
      state: 'scheduled',
      version: 1,
    }
  }
  if (!current || current.state !== 'scheduled' || current.version !== command.version) return
  if (command.action === 'cancel')
    return { ...current, state: 'cancelled', version: current.version + 1 }
  if (!validInterval(command.startsAt, command.endsAt)) return
  return {
    ...current,
    title: command.title ?? current.title,
    startsAt: command.startsAt,
    endsAt: command.endsAt,
    version: current.version + 1,
  }
}
