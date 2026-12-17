import type { PublicProfileSummary } from '../../../../contracts/index.ts'

export type FollowList = 'following' | 'followers'
export type ProfileRead = (
  id: string,
  tab?: FollowList,
) => Promise<
  | {
      profile: PublicProfileSummary
      following: boolean
      followingCount?: number
      followersCount?: number
      people: Array<PublicProfileSummary & { viewerFollows: boolean }>
    }
  | undefined
>
