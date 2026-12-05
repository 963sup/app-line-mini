import type { PublicProfileSummary } from '../../../contracts/index.ts'
export type FollowList = 'following' | 'followers'
export type ProfileRead = (
  id: string,
  tab?: FollowList,
) => Promise<
  { profile: PublicProfileSummary; following: boolean; people: PublicProfileSummary[] } | undefined
>
