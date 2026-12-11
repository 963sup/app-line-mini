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
const subject = v.pipe(v.string(), v.nonEmpty(), v.maxLength(128))
export const inputs = {
  list: v.object({ action: v.literal('list') }),
  listBookmarks: v.object({ action: v.literal('listBookmarks') }),
  publish: v.object({
    action: v.literal('publish'),
    subject,
    organizationId,
    url,
    description: v.pipe(v.string(), v.trim(), v.maxLength(240)),
  }),
  unpublish: v.object({
    action: v.literal('unpublish'),
    subject,
    organizationId,
  }),
  bookmark: v.object({ action: v.literal('bookmark'), subject, accountId }),
  removeBookmark: v.object({ action: v.literal('removeBookmark'), subject, accountId }),
}
const named = v.variant('action', [
  inputs.list,
  inputs.listBookmarks,
  inputs.publish,
  inputs.unpublish,
  inputs.bookmark,
  inputs.removeBookmark,
])
const legacySave = v.pipe(
  v.object({
    action: v.literal('save'),
    subject,
    accountId,
    saved: v.boolean(),
  }),
  v.transform(({ subject, accountId, saved }) => ({
    action: saved ? ('bookmark' as const) : ('removeBookmark' as const),
    subject,
    accountId,
  })),
)
export const schema = v.union([named, legacySave])
export const parseSponsors = (input: unknown) => v.parse(schema, input)
export type SponsorCommand = v.InferOutput<typeof schema>
export type { SponsorAccount, SponsorProfile } from '../../../domain/sponsors/sponsor-page.ts'
