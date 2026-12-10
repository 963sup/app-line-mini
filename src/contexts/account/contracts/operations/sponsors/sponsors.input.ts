import * as v from 'valibot'
import { isOrganizationId } from '../../account-selection.ts'

const accountId = v.pipe(
  v.string(),
  v.regex(/^[^/]{1,128}$/),
  v.check((value) => value !== '.' && value !== '..'),
)
const url = v.pipe(
  v.string(),
  v.trim(),
  v.maxLength(512),
  v.check((value) => {
    if (!URL.canParse(value)) return false
    const parsed = new URL(value)
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password
  }),
)
const organizationId = v.optional(v.custom<string>(isOrganizationId))
export const schema = v.variant('action', [
  v.object({ action: v.literal('list') }),
  v.object({
    action: v.literal('publish'),
    subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
    organizationId,
    url,
    description: v.pipe(v.string(), v.trim(), v.maxLength(240)),
  }),
  v.object({
    action: v.literal('unpublish'),
    subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
    organizationId,
  }),
  v.object({
    action: v.literal('save'),
    subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
    accountId,
    saved: v.boolean(),
  }),
])
export const parseSponsors = (input: unknown) => v.parse(schema, input)
export type SponsorCommand = v.InferOutput<typeof schema>
export type SponsorProfile = { url: string; description: string }
export type SponsorAccount = {
  id: string
  name: string
  kind: 'User' | 'Organization'
  profile?: SponsorProfile
}
