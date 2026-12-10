/** @publicHttpRoute /api/user/profile */
import { parseProfileStatus } from '../../../../../contexts/account/contracts/operations/profile/status.input.ts'
import { jsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { changeUserProfile } from '../../../../../bootstrap/operations/account/profile/user-profile.server.ts'

function parse(value: unknown) {
  const { action } = resourceFields(value, ['action'])
  if (action === 'set-status' || action === 'clear-status') return parseProfileStatus(value)
  if (action === 'delete') {
    if (!value || typeof value !== 'object' || !('confirm' in value) || value.confirm !== true)
      throw new Error('需要確認刪除')
    return { action } as const
  }
  if (action !== 'rename') throw new Error('無效的使用者操作')
  const bio = value && typeof value === 'object' && 'bio' in value ? value.bio : undefined
  if (bio !== undefined && (typeof bio !== 'string' || bio.length > 512))
    throw new Error('Bio 最多 512 字元')
  const details: { company?: string; location?: string; avatarUrl?: string } = {}
  for (const key of ['company', 'location', 'avatarUrl'] as const) {
    if (!value || typeof value !== 'object' || !(key in value)) continue
    const field: unknown = Reflect.get(value, key)
    if (typeof field !== 'string' || field.length > 512) throw new Error('無效的個人資料')
    const text = field.trim()
    if (key === 'avatarUrl' && text && (!URL.canParse(text) || new URL(text).protocol !== 'https:'))
      throw new Error('頭像需要 HTTPS 網址')
    details[key] = text
  }
  return {
    action,
    details,
    bio: bio?.trim(),
    name: resourceFields(value, ['name']).name.trim(),
  } as const
}

export function manageUserProfile({ request }: { request: Request }) {
  return jsonEndpoint(request, parse, (input) => withPrincipal(request, input, changeUserProfile))
}
