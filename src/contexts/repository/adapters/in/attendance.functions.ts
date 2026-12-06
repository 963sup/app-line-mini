import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { withPrincipal } from '../../../../composition/auth.server'
import { operationResponse } from '../../../../integrations/http/server-function-middleware'
import { isOrganizationId } from '../../../account/contracts/index'
import type { AttendanceInput } from '../../contracts/attendance'
import { perform } from '../../composition/attendance.server'

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export const repositoryAttendance = createServerFn({ method: 'POST' })
  .middleware([operationResponse])
  .validator((input: AttendanceInput) => {
    if (!input || !isOrganizationId(input.ownerId) || typeof input.repositoryId !== 'string' ||
        !uuid.test(input.repositoryId)) throw new Error('無效的出勤範圍')
    if (input.action === 'list') {
      const { member, from, until } = input
      if ((member !== undefined && (typeof member !== 'string' || !member.trim() || member.length > 128)) ||
          (from !== undefined && (!Number.isSafeInteger(from) || from < 0)) ||
          (until !== undefined && (!Number.isSafeInteger(until) || until <= (from ?? 0))))
        throw new Error('無效的出勤查詢條件')
      return input
    }
    if ((input.action !== 'check-in' && input.action !== 'check-out') ||
        typeof input.requestId !== 'string' || !uuid.test(input.requestId) ||
        (input.action === 'check-out' && (typeof input.sessionId !== 'string' ||
          !/^[0-9a-f]{64}$/.test(input.sessionId)))) throw new Error('無效的出勤操作')
    const location = input.location
    if (location == null) return { ...input, location: null }
    const { latitude, longitude, accuracy, capturedAt } = location
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
        !Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
        !Number.isFinite(accuracy) || accuracy < 0 ||
        !Number.isSafeInteger(capturedAt) || capturedAt <= 0 || capturedAt > 8.64e15)
      throw new Error('無效的出勤定位資料')
    return { ...input, location: { latitude, longitude, accuracy, capturedAt } }
  })
  .handler(({ data }) => withPrincipal(getRequest(), data, perform))
