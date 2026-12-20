import type { Liff } from '@line/liff'

/** Official LIFF friendship capabilities; availability depends on channel and client. */
export type FriendshipProtocol = Pick<Liff, 'getFriendship' | 'requestFriendship'>
