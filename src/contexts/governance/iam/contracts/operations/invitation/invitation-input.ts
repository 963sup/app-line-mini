import * as v from 'valibot'
import { resourceFieldSchema } from '../../../../../../core/resource/input.ts'
import { isOwnerAccountId } from '../../../../organization/contracts/index.ts'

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
