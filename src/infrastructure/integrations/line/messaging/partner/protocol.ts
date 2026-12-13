import type { messagingApi, moduleAttach, moduleOperation, shop } from '@line/bot-sdk'

/** Restricted official partner product contracts, reserved only; no API eligibility, routing or activation is implied. */
export type PartnerNotificationProtocol = Pick<
  messagingApi.MessagingApiClient,
  | 'getPNPMessageStatistics'
  | 'getPNPTemplatedMessageStatistics'
  | 'pushMessagesByPhone'
  | 'pushTemplatedMessagesByPhone'
>

export type PartnerModuleProtocol = Pick<
  moduleOperation.LineModuleClient,
  'acquireChatControl' | 'detachModule' | 'getModules' | 'releaseChatControl'
>

export type PartnerAttachProtocol = Pick<moduleAttach.LineModuleAttachClient, 'attachModule'>

export type PartnerShopProtocol = Pick<shop.ShopClient, 'missionStickerV3'>
