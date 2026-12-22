import type { PublicProfileSummary } from '../../contracts/social-public.api.ts'

export type FollowList = 'following' | 'followers'
export type ProfileRead = (
  id: string,
  tab?: FollowList,
) => Promise<
  | {
      profile: PublicProfileSummary
      following: boolean
      updatedAt?: string
      followingCount?: number
      followersCount?: number
      people: Array<PublicProfileSummary & { viewerFollows: boolean }>
    }
  | undefined
>
