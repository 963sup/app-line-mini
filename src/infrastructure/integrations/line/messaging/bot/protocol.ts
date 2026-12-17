import type { messagingApi } from '@line/bot-sdk'

/** Official account information and account-wide quota; no client instance is created. */
export type BotProtocol = Pick<
  messagingApi.MessagingApiClient,
  'getBotInfo' | 'getMessageQuota' | 'getMessageQuotaConsumption'
>
