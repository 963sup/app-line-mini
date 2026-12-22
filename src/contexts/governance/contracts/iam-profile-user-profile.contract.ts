import * as v from 'valibot'
import { resourceFieldSchema } from './iam-resource-fields.schema.ts'
import { resourceFields, tryResourceInput } from '../../../core/resource/resource-input.core.ts'
import { parseProfileStatus } from '../../engagement/contracts/social-public.api.ts'
import { interfaceLocales } from '../../platform/contracts/preference-public.api.ts'

function parseUserProfile(value: unknown) {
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

const failure = v.object({
  message: v.string(),
  status: v.picklist(['invalid', 'forbidden', 'conflict', 'not-found', 'unauthenticated']),
})
const changeOutput = v.union([v.object({ status: v.literal('ok') }), failure])
const renameOutput = v.union([
  v.object({ status: v.literal('ok'), user: v.object({ id: v.string(), name: v.string() }) }),
  failure,
])

const parseInput = tryResourceInput(parseUserProfile)
function inputSchema<const TEntries extends v.ObjectEntries>(entries: TEntries) {
  return v.pipe(
    v.looseObject(entries),
    v.transform((value) => parseInput(value)),
    v.guard((value) => value !== undefined, '無效的操作輸入'),
  )
}
const actions = {
  'set-interface-locale': {
    operationId: 'account.profile.setInterfaceLocale',
    input: v.object({
      action: v.literal('set-interface-locale'),
      expectedSubject: resourceFieldSchema,
      locale: v.picklist(interfaceLocales),
    }),
    output: changeOutput,
  },
  rename: {
    operationId: 'account.profile.update',
    input: inputSchema({
      action: v.literal('rename'),
      name: resourceFieldSchema,
      bio: v.optional(v.string()),
      company: v.optional(v.string()),
      location: v.optional(v.string()),
      avatarUrl: v.optional(v.string()),
    }),
    output: renameOutput,
  },
  delete: {
    operationId: 'account.profile.delete',
    input: inputSchema({ action: v.literal('delete'), confirm: v.literal(true) }),
    output: changeOutput,
  },
  'set-status': {
    operationId: 'account.profileStatus.set',
    input: inputSchema({
      action: v.literal('set-status'),
      expectedSubject: resourceFieldSchema,
      message: v.string(),
      emoji: v.string(),
      busy: v.boolean(),
      organizationId: v.nullable(v.string()),
      expiration: v.string(),
    }),
    output: changeOutput,
  },
  'clear-status': {
    operationId: 'account.profileStatus.clear',
    input: inputSchema({ action: v.literal('clear-status'), expectedSubject: resourceFieldSchema }),
    output: changeOutput,
  },
}

export const userProfileContract = {
  authentication: 'required',
  http: { method: 'PATCH', path: '/api/user/', status: 200 },
  actions,
  input: v.union([
    actions['set-interface-locale'].input,
    actions.rename.input,
    actions.delete.input,
    actions['set-status'].input,
    actions['clear-status'].input,
  ]),
  outputFor(input: { action: string }) {
    return input.action === 'rename' ? renameOutput : changeOutput
  },
} as const
