import { resourceFields } from '../../../../../core/resource/input.ts'
export function parseReadPublicProfileInput(input: unknown) {
  const { subject, profileId } = resourceFields(input, ['subject', 'profileId'])
  const tab = input && typeof input === 'object' && 'tab' in input ? input.tab : undefined
  if (tab !== undefined && tab !== 'following' && tab !== 'followers')
    throw new Error('無效使用者清單')
  return { subject, profileId, tab } as const
}
