import type { Liff } from '@line/liff'

/** Official shortcut capability, subject to verified platform and client availability. */
export type ShortcutProtocol = Pick<Liff, 'createShortcutOnHomeScreen'>
