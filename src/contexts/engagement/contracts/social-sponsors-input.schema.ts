import { isResourceSegment } from '../../../core/resource/resource-input.core.ts'
import * as v from 'valibot'
import { isOrganizationId } from '../../governance/contracts/organization-public.api.ts'

const resourceSegmentSchema = v.custom<string>(isResourceSegment)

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
  bookmark: v.object({ action: v.literal('bookmark'), subject, accountId: resourceSegmentSchema }),
  removeBookmark: v.object({
    action: v.literal('removeBookmark'),
    subject,
    accountId: resourceSegmentSchema,
  }),
}
export const schema = v.variant('action', [
  inputs.list,
  inputs.listBookmarks,
  inputs.publish,
  inputs.unpublish,
  inputs.bookmark,
  inputs.removeBookmark,
])
export type SponsorCommand = v.InferOutput<typeof schema>
export type { SponsorAccount } from '../domain/social-sponsors-sponsor-page.aggregate.ts'
