import type { messagingApi } from '@line/bot-sdk'

/** Official rich menu management, validation and binary assets; existing publishing workflow remains authoritative. */
export type RichMenuProtocol = Pick<
  messagingApi.MessagingApiClient,
  | 'cancelDefaultRichMenu'
  | 'createRichMenu'
  | 'createRichMenuAlias'
  | 'deleteRichMenu'
  | 'deleteRichMenuAlias'
  | 'getDefaultRichMenuId'
  | 'getRichMenu'
  | 'getRichMenuAlias'
  | 'getRichMenuAliasList'
  | 'getRichMenuBatchProgress'
  | 'getRichMenuIdOfUser'
  | 'getRichMenuList'
  | 'linkRichMenuIdToUser'
  | 'linkRichMenuIdToUsers'
  | 'richMenuBatch'
  | 'setDefaultRichMenu'
  | 'unlinkRichMenuIdFromUser'
  | 'unlinkRichMenuIdFromUsers'
  | 'updateRichMenuAlias'
  | 'validateRichMenuBatchRequest'
  | 'validateRichMenuObject'
>

export type RichMenuImageProtocol = Pick<
  messagingApi.MessagingApiBlobClient,
  'getRichMenuImage' | 'setRichMenuImage'
>
