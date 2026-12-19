import { resourceFields } from '../../../../../../core/resource/input.ts'
import { isOrganizationId } from '../../../../organization/contracts/index.ts'
import {
  isProfileStatusExpiration,
  profileStatusLimit,
} from '../../../../../engagement/social/contracts/index.ts'
import type { ProfileStatusCommand } from '../../../../../engagement/social/contracts/index.ts'

const singleEmoji = new RegExp('^\\p{RGI_Emoji}$', 'v')

export function parseProfileStatus(value: unknown): ProfileStatusCommand {
  if (!value || typeof value !== 'object') throw new Error('無效的個人狀態')
  const { expectedSubject } = resourceFields(value, ['expectedSubject'])
  if ('action' in value && value.action === 'clear-status') {
    return { action: 'clear-status', expectedSubject }
  }
  const fields = value as Record<string, unknown>
  const { message, emoji, busy, organizationId, expiration } = fields
  if (
    typeof message !== 'string' ||
    Array.from(message).length > profileStatusLimit ||
    typeof emoji !== 'string' ||
    (emoji !== '' && !singleEmoji.test(emoji)) ||
    typeof busy !== 'boolean' ||
    (organizationId !== null && !isOrganizationId(organizationId)) ||
    !isProfileStatusExpiration(expiration) ||
    (!message.trim() && !emoji && !busy)
  )
    throw new Error('無效的個人狀態')
  return {
    action: 'set-status',
    expectedSubject,
    message: message.trim(),
    emoji,
    busy,
    organizationId,
    expiration,
  }
}
