import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import { isOwnerAccountId } from './organization-public.api.ts'

export const invitationResourceId = v.pipe(
  resourceFieldSchema,
  v.check((value) => !value.includes('/') && value !== '.' && value !== '..', '無效的識別碼'),
)

export const invitationTarget = v.pipe(
  v.object({ ownerId: invitationResourceId, repositoryId: v.exactOptional(invitationResourceId) }),
  v.check(
    ({ ownerId, repositoryId }) => repositoryId !== undefined || isOwnerAccountId(ownerId),
    '無效的帳戶',
  ),
)
