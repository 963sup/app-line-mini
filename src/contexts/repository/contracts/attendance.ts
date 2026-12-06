export type AttendanceEvent = {
  type: 'attendance.checked-in' | 'attendance.checked-out'
  id: string
  repositoryId: string
  ownerId: string
  sessionId: string
  actorId: string
  occurredAt: number
}

export type AttendanceLocation = {
  latitude: number
  longitude: number
  accuracy: number
  capturedAt: number
}

export type AttendanceSession = {
  id: string
  subject: string
  checkedInAt: number
  checkedOutAt?: number
  checkInLocation?: AttendanceLocation | null
  checkOutLocation?: AttendanceLocation | null
}

export type AttendanceInput = {
  ownerId: string
  repositoryId: string
} & (
  | { action: 'list'; member?: string; from?: number; until?: number }
  | { action: 'check-in'; requestId: string; location?: AttendanceLocation | null }
  | { action: 'check-out'; requestId: string; sessionId: string; location?: AttendanceLocation | null }
)
