import { failure } from './iam-profile-change.schema.ts'
import * as v from 'valibot'
import { resourceFieldSchema } from './iam-resource-fields.schema.ts'
import { resourceFields, tryResourceInput } from '../../../core/resource/resource-input.core.ts'

function parseUserProfile(value: unknown) {
  const action = 'rename' as const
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

const renameOutput = v.union([
  v.object({ status: v.literal('ok'), user: v.object({ id: v.string(), name: v.string() }) }),
  failure,
])

const parseInput = tryResourceInput(parseUserProfile)
export const userProfileContract = {
  operationId: 'account.profile.update',
  authentication: 'required',
  http: { method: 'PATCH', path: '/api/user/', status: 200 },
  input: v.pipe(
    v.strictObject({
      name: resourceFieldSchema,
      bio: v.optional(v.string()),
      company: v.optional(v.string()),
      location: v.optional(v.string()),
      avatarUrl: v.optional(v.string()),
    }),
    v.transform((value) => parseInput(value)),
    v.guard((value) => value !== undefined, '無效的個人資料'),
  ),
  output: renameOutput,
} as const
