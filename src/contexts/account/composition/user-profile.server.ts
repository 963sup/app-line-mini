/** @publicHttpRoute /api/user/profile */
import { jsonEndpoint, resourceFields } from '../../../integrations/http/operation.ts'
import { renameFirestoreProfile, removeFirestoreProfile } from '../adapters/out/firestore-profile.server.ts'
import { withPrincipal } from '../../../composition/auth.server.ts'

export function manageUserProfile({ request }: { request: Request }) {
  return jsonEndpoint(
    request,
    (value) => {
      const { action } = resourceFields(value, ['action'])
      if (action === 'delete') {
        if (!value || typeof value !== 'object' || !('confirm' in value) || value.confirm !== true)
          throw new Error('需要確認刪除')
        return { action } as const
      }
      if (action !== 'rename') throw new Error('無效的使用者操作')
      return { action, name: resourceFields(value, ['name']).name.trim() } as const
    },
    (input) =>
      withPrincipal(request, input, async ({ subject }, command) => {
        if (command.action === 'delete') {
          const removed = await removeFirestoreProfile(subject)
          return { status: removed ? 'ok' : 'conflict' }
        }
        const renamed = await renameFirestoreProfile(subject, command.name)
        return renamed
          ? { status: 'ok', user: { id: subject, name: command.name } }
          : { status: 'not-found' }
      }),
  )
}
