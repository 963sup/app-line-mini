import type { Liff } from '@line/liff'

/** Official environment, locale, permission and extension interfaces; no initialization or permission request occurs here. */
export type LiffEnvironmentProtocol = Pick<
  Liff,
  | 'getOS'
  | 'getVersion'
  | 'getLanguage'
  | 'getAppLanguage'
  | 'getOrigins'
  | 'isInClient'
  | 'getContext'
  | 'getLineVersion'
  | 'isApiAvailable'
  | 'getIsVideoAutoPlay'
  | 'permission'
  | 'use'
  | 'scanCodeV2'
>
